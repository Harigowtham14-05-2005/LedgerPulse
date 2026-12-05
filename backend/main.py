"""LedgerPulse FastAPI backend with scikit-learn ML, Receipt OCR, and Supabase sync."""

from collections import defaultdict, deque
import json
import logging
import os
import re
import time
import uuid as uuid_lib
from typing import Deque, Dict, List, Literal, Optional

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from database import (
    has_recent_duplicate_hash,
    init_db,
    insert_anomaly,
    insert_teen_request,
    insert_transaction_idempotent,
    is_supabase_enabled,
    list_anomalies,
    list_teen_requests,
    list_transactions,
    update_anomaly_status,
    update_teen_request_status,
)
from ml_engine import ml_engine
from receipt_ocr import extract_receipt_data

init_db()

app = FastAPI(
    title="LedgerPulse API",
    description="AI-driven Personal, Family & MSME Finance Ecosystem (PS-FIN-01)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https://.*\.netlify\.app|https://.*\.onrender\.com|http://localhost(:\d+)?",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


RATE_LIMIT_MAX_REQUESTS = 120
RATE_LIMIT_WINDOW_SECONDS = 60
_RATE_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    """Attach security headers and enforce per-IP sliding-window rate limiting."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = _RATE_BUCKETS[client_ip]
    while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_MAX_REQUESTS:
        return JSONResponse(
            status_code=429,
            content={"detail": "Rate limit exceeded. Please try again shortly."},
        )
    bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


class AutotagRequest(BaseModel):
    merchant: str = Field(..., max_length=200)
    tier: Literal["personal", "family", "msme"] = "personal"


class AnomalyCheckRequest(BaseModel):
    amount: float = Field(..., gt=0, le=10000000)
    hour_of_day: int = Field(14, ge=0, le=23)
    type: Literal["expense", "income"] = "expense"


class TransactionCreateRequest(BaseModel):
    uuid: Optional[str] = Field(None, max_length=64)
    user_id: Optional[str] = Field(None, max_length=64)
    tier: Literal["personal", "family", "msme"]
    type: Literal["expense", "income"]
    merchant: str = Field(..., min_length=1, max_length=120)
    amount: float = Field(..., gt=0, le=10000000)
    payment_method: Literal["UPI", "Cash", "Credit (AR/AP)"] = "UPI"
    duplicate_guard_enabled: bool = True
    hour_of_day: int = Field(14, ge=0, le=23)


class OutboxSyncItem(BaseModel):
    id: str
    uuid: str
    title: str
    tier: Literal["personal", "family", "msme"]
    type: Literal["expense", "income"]
    amount: float = Field(..., gt=0)
    payment_method: Literal["UPI", "Cash", "Credit (AR/AP)"] = "UPI"
    created_at: str = "Offline"


class OutboxSyncBatchRequest(BaseModel):
    user_id: Optional[str] = None
    items: List[OutboxSyncItem]


class DecisionRequest(BaseModel):
    decision: str


class SmsIngestRequest(BaseModel):
    raw_sms: str = Field(..., min_length=1, max_length=1000)
    tier: Literal["personal", "family", "msme"] = "personal"
    auto_save: bool = False


class ReceiptOcrRequest(BaseModel):
    image_base64: str = Field(..., min_length=10, max_length=8000000)
    mime_type: str = Field("image/jpeg", max_length=50)
    tier: Literal["personal", "family", "msme"] = "msme"


def _parse_indian_bank_sms(raw_sms: str) -> dict:
    text = (raw_sms or "").strip()
    lower = text.lower()

    # Extract amount: Rs. 640.00 / INR 1,850 / ₹420
    amt_match = re.search(
        r"(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", text, re.IGNORECASE
    )
    amount = float(amt_match.group(1).replace(",", "")) if amt_match else 0.0

    # Determine transaction type
    is_income = bool(
        re.search(r"\b(credited|received|deposited|refund|cashback)\b", lower)
    ) and not bool(re.search(r"\b(debited|paid|sent|spent|withdrawn)\b", lower))
    tx_type = "income" if is_income else "expense"

    # Extract merchant
    merchant_match = re.search(
        r"(?:to|at|from|towards|vpa)\s+([A-Za-z0-9 &._-]{2,40}?)(?=\s+(?:via|on|using|ref|upi|avl|bal|$|\.))",
        text,
        re.IGNORECASE,
    )
    merchant = merchant_match.group(1).strip(" .:-") if merchant_match else "UPI Transfer"
    payment_method = "UPI" if ("upi" in lower or "vpa" in lower or "gpay" in lower or "phonepe" in lower or "paytm" in lower) else "Cash" if "cash" in lower else "UPI"

    return {
        "amount": amount,
        "type": tx_type,
        "merchant": merchant,
        "payment_method": payment_method,
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "LedgerPulse FastAPI + scikit-learn",
        "database": "supabase" if is_supabase_enabled() else "sqlite",
    }


@app.post("/ml/autotag")
def autotag(req: AutotagRequest):
    return ml_engine.autotag(req.merchant, req.tier)


@app.post("/ml/anomaly-check")
def anomaly_check(req: AnomalyCheckRequest):
    return ml_engine.score_anomaly(req.amount, req.hour_of_day, req.type)


@app.get("/ml/metrics")
def ml_metrics():
    return ml_engine.get_metrics()


@app.post("/ml/retrain")
def ml_retrain():
    return {"status": "retrained", "metrics": ml_engine.retrain()}


@app.get("/transactions")
def get_transactions(tier: Optional[str] = None, user_id: Optional[str] = None):
    return {"transactions": list_transactions(tier, user_id)}


@app.get("/transactions/summary")
def get_transactions_summary(user_id: Optional[str] = None):
    txs = list_transactions(user_id=user_id)
    total_credit = sum(float(t["amount"]) for t in txs if t.get("type") == "income")
    total_debit = sum(float(t["amount"]) for t in txs if t.get("type") == "expense")
    return {
        "count": len(txs),
        "total_credit": total_credit,
        "total_debit": total_debit,
        "net_balance": total_credit - total_debit,
    }


@app.post("/transactions")
def create_transaction(req: TransactionCreateRequest):
    tx_uuid = req.uuid or str(uuid_lib.uuid4())
    dedupe_hash = ml_engine.compute_5min_dedupe_hash(
        req.tier, req.merchant, req.amount
    )

    if req.duplicate_guard_enabled and has_recent_duplicate_hash(dedupe_hash):
        alert_id = f"anom-{int(time.time() * 1000)}"
        insert_anomaly(
            {
                "id": alert_id,
                "user_id": req.user_id,
                "kind": "duplicate_hash",
                "title": "Duplicate Bill Blocked",
                "amount": req.amount,
                "merchant": req.merchant,
                "reason": "5-min duplicate hash matched prior entry",
                "timestamp_label": "Just now",
                "status": "pending",
            }
        )
        return {
            "status": "blocked_duplicate",
            "uuid": tx_uuid,
            "message": f"5-min duplicate hash detected for {req.merchant}. Routed to AI Guard.",
        }

    tag = ml_engine.autotag(req.merchant, req.tier)
    anom = ml_engine.score_anomaly(req.amount, req.hour_of_day, req.type)
    if anom["is_anomaly"]:
        insert_anomaly(
            {
                "id": f"anom-{int(time.time() * 1000)}",
                "user_id": req.user_id,
                "kind": "isolation_forest",
                "title": "Isolation Forest Anomaly",
                "amount": req.amount,
                "merchant": req.merchant,
                "reason": anom["reason"],
                "timestamp_label": "Just now",
                "status": "pending",
            }
        )

    tx_record = {
        "id": f"tx-{int(time.time() * 1000)}",
        "user_id": req.user_id,
        "uuid": tx_uuid,
        "tier": req.tier,
        "type": req.type,
        "merchant": req.merchant,
        "category": tag["category"],
        "ml_confidence": tag["confidence"],
        "amount": req.amount,
        "payment_method": req.payment_method,
        "dedupe_hash": dedupe_hash,
        "timestamp_label": "Just now",
        "status": "synced",
    }
    inserted = insert_transaction_idempotent(tx_record)
    if inserted:
        ml_engine.refresh_anomaly_baseline(list_transactions())
    return {
        "status": "flagged_anomaly" if anom["is_anomaly"] else "saved",
        "inserted": inserted,
        "uuid": tx_uuid,
        "tag": tag,
        "transaction": tx_record,
    }


@app.post("/sync/outbox")
def sync_outbox(batch: OutboxSyncBatchRequest):
    synced_uuids: List[str] = []
    skipped_duplicates: List[str] = []

    for item in batch.items:
        tag = ml_engine.autotag(item.title, item.tier)
        dedupe_hash = ml_engine.compute_5min_dedupe_hash(
            item.tier, item.title, item.amount
        )
        inserted = insert_transaction_idempotent(
            {
                "id": f"tx-sync-{item.id}",
                "user_id": batch.user_id,
                "uuid": item.uuid,
                "tier": item.tier,
                "type": item.type,
                "merchant": item.title,
                "category": tag["category"],
                "ml_confidence": tag["confidence"],
                "amount": item.amount,
                "payment_method": item.payment_method,
                "dedupe_hash": dedupe_hash,
                "timestamp_label": "Synced just now",
                "status": "synced",
            }
        )
        if inserted:
            synced_uuids.append(item.uuid)
        else:
            skipped_duplicates.append(item.uuid)

    if synced_uuids:
        ml_engine.refresh_anomaly_baseline(list_transactions())

    return {
        "synced_count": len(synced_uuids),
        "skipped_idempotent": len(skipped_duplicates),
        "synced_uuids": synced_uuids,
    }


@app.get("/teen-requests")
def get_teen_requests(user_id: Optional[str] = None):
    return {"requests": list_teen_requests(user_id)}


@app.post("/teen-requests/demo")
def create_demo_teen_request(daily_cap: float = 500.0):
    req = {
        "id": f"teen-{int(time.time() * 1000)}",
        "teen_name": "Aarav (Teen)",
        "merchant": "Electronics & Console UPI",
        "amount": 10000.0,
        "daily_cap": daily_cap,
        "spent_today": 320.0,
        "timestamp_label": "Live Demo • Just now",
        "status": "pending",
    }
    insert_teen_request(req)
    return {"request": req}


@app.post("/teen-requests/{req_id}/decision")
def decide_teen_request(req_id: str, body: DecisionRequest):
    if body.decision not in ("approved", "denied"):
        raise HTTPException(status_code=400, detail="Decision must be approved or denied")
    updated = update_teen_request_status(req_id, body.decision)
    if not updated:
        raise HTTPException(status_code=404, detail="Teen request not found")

    if body.decision == "approved":
        insert_transaction_idempotent(
            {
                "id": f"tx-teen-{int(time.time() * 1000)}",
                "uuid": str(uuid_lib.uuid4()),
                "tier": "family",
                "type": "expense",
                "merchant": f"{updated['teen_name']} • {updated['merchant']}",
                "category": "Teen Spend Gate",
                "ml_confidence": 98,
                "amount": updated["amount"],
                "payment_method": "UPI",
                "dedupe_hash": ml_engine.compute_5min_dedupe_hash(
                    "family", updated["merchant"], updated["amount"]
                ),
                "timestamp_label": "Approved just now",
                "status": "synced",
            }
        )
    return {"request": updated}


@app.get("/anomalies")
def get_anomalies(user_id: Optional[str] = None):
    return {"anomalies": list_anomalies(user_id)}


@app.post("/anomalies/{alert_id}/decision")
def decide_anomaly(alert_id: str, body: DecisionRequest):
    if body.decision not in ("blocked", "overridden", "confirmed", "flagged"):
        raise HTTPException(status_code=400, detail="Invalid anomaly decision")
    ok = update_anomaly_status(alert_id, body.decision)
    if not ok:
        raise HTTPException(status_code=404, detail="Anomaly alert not found")
    return {"id": alert_id, "status": body.decision}


@app.get("/forecast/30d")
def get_forecast(safety_buffer: float = 10000.0):
    return ml_engine.build_30d_forecast(safety_buffer, list_transactions())


@app.post("/ingest/sms")
def ingest_sms(req: SmsIngestRequest):
    parsed = _parse_indian_bank_sms(req.raw_sms)
    tag = ml_engine.autotag(parsed["merchant"], req.tier)
    anom = (
        ml_engine.score_anomaly(parsed["amount"], 14, parsed["type"])
        if parsed["amount"] > 0
        else {"is_anomaly": False, "z_score": 0.0, "reason": "No amount parsed"}
    )

    if req.auto_save and parsed["amount"] > 0:
        created = create_transaction(
            TransactionCreateRequest(
                tier=req.tier,
                type=parsed["type"],
                merchant=parsed["merchant"],
                amount=parsed["amount"],
                payment_method=parsed["payment_method"],
            )
        )
        return {"parsed": parsed, "tag": tag, "anomaly": anom, "saved": created}

    return {"parsed": parsed, "tag": tag, "anomaly": anom}


@app.post("/ml/ocr-receipt")
def ocr_receipt(req: ReceiptOcrRequest):
    try:
        parsed = extract_receipt_data(req.image_base64, req.mime_type)
        tag = ml_engine.autotag(parsed["merchant"], req.tier)
        return {
            "status": "ok",
            "merchant": parsed["merchant"],
            "amount": parsed["amount"],
            "type": parsed["type"],
            "payment_method": parsed["payment_method"],
            "engine": parsed["engine"],
            "raw_text": parsed.get("raw_text", ""),
            "tag": tag,
        }
    except Exception as exc:
        logging.exception("Receipt OCR failed: %s", exc)
        raise HTTPException(status_code=502, detail="Receipt OCR processing failed")
