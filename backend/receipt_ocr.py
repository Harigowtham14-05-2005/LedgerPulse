import base64
import json
import logging
import os
import platform
import re
import shutil
import subprocess
import tempfile
from typing import Any, Dict, List, Optional

import httpx

BASE_DIR = os.path.dirname(__file__)
SWIFT_OCR_SCRIPT = os.path.join(BASE_DIR, "vision_ocr.swift")
SWIFT_OCR_BIN = os.path.join(BASE_DIR, "vision_ocr")


def _try_ollama_vision(image_base64: str) -> Optional[Dict[str, Any]]:
    """Use local Ollama vision model if Ollama is running with a vision model."""
    try:
        with httpx.Client(timeout=2.0) as client:
            tags_res = client.get("http://localhost:11434/api/tags")
            if tags_res.status_code != 200:
                return None
            models = [m.get("name", "") for m in tags_res.json().get("models", [])]
            vision_model = next(
                (
                    m
                    for m in models
                    if any(v in m.lower() for v in ("vision", "llava", "minicpm", "moondream"))
                ),
                None,
            )
            if not vision_model:
                return None

        prompt = (
            "Extract transaction details from this Indian shop bill/receipt. "
            "Reply ONLY with valid JSON: "
            '{"merchant": "string", "amount": number, "type": "expense" or "income", "payment_method": "UPI" or "Cash" or "Credit (AR/AP)"}.'
        )
        with httpx.Client(timeout=20.0) as client:
            gen_res = client.post(
                "http://localhost:11434/api/generate",
                json={
                    "model": vision_model,
                    "prompt": prompt,
                    "images": [image_base64],
                    "stream": False,
                },
            )
            if gen_res.status_code != 200:
                return None
            raw = gen_res.json().get("response", "")
            cleaned = re.sub(r"```json|```", "", raw).strip()
            parsed = json.loads(cleaned)
            return {
                "merchant": str(parsed.get("merchant") or "Receipt Vendor"),
                "amount": float(parsed.get("amount") or 0),
                "type": "income" if parsed.get("type") == "income" else "expense",
                "payment_method": (
                    parsed.get("payment_method")
                    if parsed.get("payment_method") in ("UPI", "Cash", "Credit (AR/AP)")
                    else "Cash"
                ),
                "engine": f"Ollama ({vision_model})",
                "raw_text": raw,
            }
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        logging.debug("Ollama vision unavailable: %s", exc)
        return None


def _run_apple_vision_ocr(image_path: str) -> List[str]:
    cmd = (
        [SWIFT_OCR_BIN, image_path]
        if os.path.exists(SWIFT_OCR_BIN)
        else ["/usr/bin/swift", SWIFT_OCR_SCRIPT, image_path]
    )
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=25,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or "Apple Vision OCR failed")
    return [line.strip() for line in proc.stdout.splitlines() if line.strip()]


def _parse_receipt_lines(lines: List[str]) -> Dict[str, Any]:
    full_text = "\n".join(lines)
    lower = full_text.lower()

    # Pick merchant from top non-numeric header line
    merchant = "Receipt Vendor"
    for line in lines[:5]:
        if re.search(r"[A-Za-z]{3,}", line) and not re.search(
            r"\b(tax|invoice|bill|receipt|gst|date|time|qty|total)\b", line.lower()
        ):
            merchant = line[:45].strip()
            break

    # Extract amount: prefer lines mentioning Total / Grand Total / Net / Payable
    amount = 0.0
    total_candidates: List[float] = []
    all_candidates: List[float] = []

    for line in lines:
        nums = re.findall(r"(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", line, re.I)
        vals = []
        for n in nums:
            try:
                v = float(n.replace(",", ""))
                if 1.0 <= v <= 1000000.0:
                    vals.append(v)
            except ValueError:
                pass
        if not vals:
            continue
        all_candidates.extend(vals)
        if re.search(r"\b(grand total|net total|total|amount payable|paid|bill amt)\b", line, re.I):
            total_candidates.extend(vals)

    if total_candidates:
        amount = max(total_candidates)
    elif all_candidates:
        amount = max(all_candidates)

    payment_method = (
        "UPI"
        if any(k in lower for k in ("upi", "gpay", "phonepe", "paytm", "bhim", "qr"))
        else "Cash"
    )

    return {
        "merchant": merchant,
        "amount": round(amount, 2),
        "type": "expense",
        "payment_method": payment_method,
        "engine": "Apple Vision OCR (Free Local)",
        "raw_text": full_text,
    }


def _run_tesseract_ocr(image_path: str) -> List[str]:
    proc = subprocess.run(
        ["tesseract", image_path, "stdout"],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or "Tesseract OCR failed")
    return [line.strip() for line in proc.stdout.splitlines() if line.strip()]


def extract_receipt_data(image_base64: str, mime_type: str = "image/jpeg") -> Dict[str, Any]:
    ollama_res = _try_ollama_vision(image_base64)
    if ollama_res and ollama_res.get("amount", 0) > 0:
        return ollama_res

    ext = ".png" if "png" in mime_type.lower() else ".jpg"
    tmp_path = ""
    try:
        raw_bytes = base64.b64decode(image_base64)
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(raw_bytes)
            tmp_path = tmp.name

        if platform.system() == "Darwin":
            lines = _run_apple_vision_ocr(tmp_path)
            return _parse_receipt_lines(lines)

        if shutil.which("tesseract"):
            lines = _run_tesseract_ocr(tmp_path)
            parsed = _parse_receipt_lines(lines)
            parsed["engine"] = "Tesseract OCR (Free Cloud)"
            return parsed

        raise RuntimeError("No local OCR engine (Apple Vision or Tesseract) available")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)
