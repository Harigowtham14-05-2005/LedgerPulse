"""Database persistence layer supporting Supabase REST API with local SQLite fallback."""

import os
import sqlite3
from contextlib import contextmanager
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(__file__)
load_dotenv(os.path.join(BASE_DIR, ".env"))
load_dotenv(os.path.join(os.path.dirname(BASE_DIR), ".env"))

DB_PATH = os.path.join(BASE_DIR, "ledgerpulse.db")

SUPABASE_URL = (
    os.getenv("SUPABASE_URL") or os.getenv("EXPO_PUBLIC_SUPABASE_URL") or ""
).rstrip("/")
SUPABASE_KEY = (
    os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    or os.getenv("SUPABASE_KEY")
    or os.getenv("SUPABASE_ANON_KEY")
    or os.getenv("EXPO_PUBLIC_SUPABASE_ANON_KEY")
    or ""
)


def is_supabase_enabled() -> bool:
    return bool(SUPABASE_URL and SUPABASE_KEY and "your-project-ref" not in SUPABASE_URL)


def _sb_headers(extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
    }
    if extra:
        headers.update(extra)
    return headers


def _sb_request(
    method: str,
    table: str,
    params: Optional[Dict[str, str]] = None,
    json_body: Any = None,
    extra_headers: Optional[Dict[str, str]] = None,
) -> httpx.Response:
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    with httpx.Client(timeout=8.0) as client:
        res = client.request(
            method,
            url,
            params=params,
            json=json_body,
            headers=_sb_headers(extra_headers),
        )
        res.raise_for_status()
        return res


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def _init_sqlite() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS ledger_transactions (
              id TEXT PRIMARY KEY,
              user_id TEXT,
              uuid TEXT UNIQUE NOT NULL,
              tier TEXT NOT NULL,
              type TEXT NOT NULL,
              merchant TEXT NOT NULL,
              category TEXT NOT NULL,
              ml_confidence INTEGER NOT NULL,
              amount REAL NOT NULL,
              payment_method TEXT NOT NULL,
              dedupe_hash TEXT NOT NULL,
              timestamp_label TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'synced'
            );

            CREATE TABLE IF NOT EXISTS teen_approval_requests (
              id TEXT PRIMARY KEY,
              user_id TEXT,
              teen_name TEXT NOT NULL,
              merchant TEXT NOT NULL,
              amount REAL NOT NULL,
              daily_cap REAL NOT NULL,
              spent_today REAL NOT NULL,
              timestamp_label TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending'
            );

            CREATE TABLE IF NOT EXISTS anomaly_alerts (
              id TEXT PRIMARY KEY,
              user_id TEXT,
              kind TEXT NOT NULL,
              title TEXT NOT NULL,
              amount REAL NOT NULL,
              merchant TEXT NOT NULL,
              reason TEXT NOT NULL,
              timestamp_label TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending'
            );
            """
        )
        for stmt in (
            "ALTER TABLE ledger_transactions ADD COLUMN user_id TEXT",
            "ALTER TABLE teen_approval_requests ADD COLUMN user_id TEXT",
            "ALTER TABLE anomaly_alerts ADD COLUMN user_id TEXT",
        ):
            try:
                conn.execute(stmt)
            except sqlite3.OperationalError:
                pass


def init_db() -> None:
    if not is_supabase_enabled():
        _init_sqlite()


def list_transactions(
    tier: Optional[str] = None, user_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    if is_supabase_enabled():
        params: Dict[str, str] = {"select": "*", "order": "created_at.desc"}
        if tier:
            params["tier"] = f"eq.{tier}"
        if user_id:
            params["user_id"] = f"eq.{user_id}"
        return _sb_request("GET", "ledger_transactions", params=params).json()

    with get_conn() as conn:
        if tier and user_id:
            rows = conn.execute(
                "SELECT * FROM ledger_transactions WHERE tier = ? AND user_id = ? ORDER BY rowid DESC",
                (tier, user_id),
            ).fetchall()
        elif tier:
            rows = conn.execute(
                "SELECT * FROM ledger_transactions WHERE tier = ? ORDER BY rowid DESC",
                (tier,),
            ).fetchall()
        elif user_id:
            rows = conn.execute(
                "SELECT * FROM ledger_transactions WHERE user_id = ? ORDER BY rowid DESC",
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM ledger_transactions ORDER BY rowid DESC"
            ).fetchall()
        return [dict(r) for r in rows]


def has_recent_duplicate_hash(dedupe_hash: str) -> bool:
    if is_supabase_enabled():
        rows = _sb_request(
            "GET",
            "ledger_transactions",
            params={"select": "id", "dedupe_hash": f"eq.{dedupe_hash}", "limit": "1"},
        ).json()
        return len(rows) > 0

    with get_conn() as conn:
        row = conn.execute(
            "SELECT id FROM ledger_transactions WHERE dedupe_hash = ? LIMIT 1",
            (dedupe_hash,),
        ).fetchone()
        return row is not None


def insert_transaction_idempotent(tx: Dict[str, Any]) -> bool:
    payload = {
        "id": tx["id"],
        "user_id": tx.get("user_id"),
        "uuid": tx["uuid"],
        "tier": tx["tier"],
        "type": tx["type"],
        "merchant": tx["merchant"],
        "category": tx["category"],
        "ml_confidence": tx["ml_confidence"],
        "amount": tx["amount"],
        "payment_method": tx["payment_method"],
        "dedupe_hash": tx["dedupe_hash"],
        "timestamp_label": tx["timestamp_label"],
        "status": tx.get("status", "synced"),
    }

    if is_supabase_enabled():
        res = _sb_request(
            "POST",
            "ledger_transactions",
            params={"on_conflict": "uuid"},
            json_body=payload,
            extra_headers={"Prefer": "resolution=ignore-duplicates,return=representation"},
        )
        return len(res.json()) > 0

    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO ledger_transactions
            (id, user_id, uuid, tier, type, merchant, category, ml_confidence, amount, payment_method, dedupe_hash, timestamp_label, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload["id"],
                payload["user_id"],
                payload["uuid"],
                payload["tier"],
                payload["type"],
                payload["merchant"],
                payload["category"],
                payload["ml_confidence"],
                payload["amount"],
                payload["payment_method"],
                payload["dedupe_hash"],
                payload["timestamp_label"],
                payload["status"],
            ),
        )
        return cur.rowcount > 0


def insert_anomaly(alert: Dict[str, Any]) -> None:
    payload = {
        "id": alert["id"],
        "user_id": alert.get("user_id"),
        "kind": alert["kind"],
        "title": alert["title"],
        "amount": alert["amount"],
        "merchant": alert["merchant"],
        "reason": alert["reason"],
        "timestamp_label": alert["timestamp_label"],
        "status": alert.get("status", "pending"),
    }

    if is_supabase_enabled():
        _sb_request(
            "POST",
            "anomaly_alerts",
            params={"on_conflict": "id"},
            json_body=payload,
            extra_headers={"Prefer": "resolution=merge-duplicates"},
        )
        return

    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO anomaly_alerts
            (id, user_id, kind, title, amount, merchant, reason, timestamp_label, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload["id"],
                payload["user_id"],
                payload["kind"],
                payload["title"],
                payload["amount"],
                payload["merchant"],
                payload["reason"],
                payload["timestamp_label"],
                payload["status"],
            ),
        )


def list_anomalies(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    if is_supabase_enabled():
        params: Dict[str, str] = {"select": "*", "order": "created_at.desc"}
        if user_id:
            params["user_id"] = f"eq.{user_id}"
        return _sb_request("GET", "anomaly_alerts", params=params).json()

    with get_conn() as conn:
        if user_id:
            rows = conn.execute(
                "SELECT * FROM anomaly_alerts WHERE user_id = ? ORDER BY rowid DESC",
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM anomaly_alerts ORDER BY rowid DESC"
            ).fetchall()
        return [dict(r) for r in rows]


def update_anomaly_status(alert_id: str, status: str) -> bool:
    if is_supabase_enabled():
        res = _sb_request(
            "PATCH",
            "anomaly_alerts",
            params={"id": f"eq.{alert_id}"},
            json_body={"status": status},
            extra_headers={"Prefer": "return=representation"},
        )
        return len(res.json()) > 0

    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE anomaly_alerts SET status = ? WHERE id = ?",
            (status, alert_id),
        )
        return cur.rowcount > 0


def list_teen_requests(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    if is_supabase_enabled():
        params: Dict[str, str] = {"select": "*", "order": "created_at.desc"}
        if user_id:
            params["user_id"] = f"eq.{user_id}"
        return _sb_request("GET", "teen_approval_requests", params=params).json()

    with get_conn() as conn:
        if user_id:
            rows = conn.execute(
                "SELECT * FROM teen_approval_requests WHERE user_id = ? ORDER BY rowid DESC",
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM teen_approval_requests ORDER BY rowid DESC"
            ).fetchall()
        return [dict(r) for r in rows]


def insert_teen_request(req: Dict[str, Any]) -> None:
    payload = {
        "id": req["id"],
        "user_id": req.get("user_id"),
        "teen_name": req["teen_name"],
        "merchant": req["merchant"],
        "amount": req["amount"],
        "daily_cap": req["daily_cap"],
        "spent_today": req["spent_today"],
        "timestamp_label": req["timestamp_label"],
        "status": req.get("status", "pending"),
    }

    if is_supabase_enabled():
        _sb_request(
            "POST",
            "teen_approval_requests",
            params={"on_conflict": "id"},
            json_body=payload,
            extra_headers={"Prefer": "resolution=merge-duplicates"},
        )
        return

    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO teen_approval_requests
            (id, user_id, teen_name, merchant, amount, daily_cap, spent_today, timestamp_label, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload["id"],
                payload["user_id"],
                payload["teen_name"],
                payload["merchant"],
                payload["amount"],
                payload["daily_cap"],
                payload["spent_today"],
                payload["timestamp_label"],
                payload["status"],
            ),
        )


def update_teen_request_status(req_id: str, status: str) -> Optional[Dict[str, Any]]:
    if is_supabase_enabled():
        rows = _sb_request(
            "PATCH",
            "teen_approval_requests",
            params={"id": f"eq.{req_id}"},
            json_body={"status": status},
            extra_headers={"Prefer": "return=representation"},
        ).json()
        return rows[0] if rows else None

    with get_conn() as conn:
        conn.execute(
            "UPDATE teen_approval_requests SET status = ? WHERE id = ?",
            (status, req_id),
        )
        row = conn.execute(
            "SELECT * FROM teen_approval_requests WHERE id = ?",
            (req_id,),
        ).fetchone()
        return dict(row) if row else None
