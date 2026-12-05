import os
import sys
import unittest

# Use isolated local SQLite DB for tests so Supabase is never mutated
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = ""

BACKEND_DIR = os.path.dirname(os.path.dirname(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient
import database
import main


class TestLedgerPulseBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        database.SUPABASE_URL = ""
        database.SUPABASE_KEY = ""
        database.DB_PATH = "/tmp/ledgerpulse_unit_test.db"
        if os.path.exists(database.DB_PATH):
            os.remove(database.DB_PATH)
        database.init_db()
        cls.client = TestClient(main.app)

    def test_health(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(res.headers.get("x-frame-options"), "DENY")
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertIn("database", body)

    def test_invalid_transaction_rejected(self):
        res = self.client.post(
            "/transactions",
            json={
                "tier": "personal",
                "type": "expense",
                "merchant": "Bad",
                "amount": -50,
                "payment_method": "UPI",
            },
        )
        self.assertEqual(res.status_code, 422)

    def test_ml_autotag(self):
        res = self.client.post(
            "/ml/autotag",
            json={"merchant": "Swiggy Instamart groceries", "tier": "personal"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["category"], "Groceries & Dining")
        self.assertGreaterEqual(body["confidence"], 80)
        self.assertIn("top_predictions", body)

    def test_ml_anomaly_check(self):
        normal = self.client.post(
            "/ml/anomaly-check",
            json={"amount": 450, "hour_of_day": 14, "type": "expense"},
        )
        self.assertEqual(normal.status_code, 200)
        self.assertFalse(normal.json()["is_anomaly"])

        anomaly = self.client.post(
            "/ml/anomaly-check",
            json={"amount": 15000, "hour_of_day": 2, "type": "expense"},
        )
        self.assertEqual(anomaly.status_code, 200)
        self.assertTrue(anomaly.json()["is_anomaly"])

    def test_ml_forecast_30d(self):
        res = self.client.get("/forecast/30d?safety_buffer=10000")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body["points"]), 8)
        self.assertIn("r2_score", body)

    def test_sms_ingest(self):
        res = self.client.post(
            "/ingest/sms",
            json={
                "raw_sms": "Rs.640.00 debited from A/c XX1234 to Swiggy Instamart via UPI",
                "tier": "personal",
                "auto_save": False,
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["parsed"]["amount"], 640.0)
        self.assertEqual(body["parsed"]["type"], "expense")
        self.assertEqual(body["parsed"]["payment_method"], "UPI")

    def test_transactions_summary_and_validation(self):
        res = self.client.get("/transactions/summary")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("total_credit", body)
        self.assertIn("total_debit", body)
        self.assertIn("net_balance", body)

        bad_decision = self.client.post(
            "/anomalies/nonexistent/decision",
            json={"decision": "invalid_status"},
        )
        self.assertEqual(bad_decision.status_code, 400)

    def test_transaction_create_and_outbox_idempotency(self):
        uid = "11111111-2222-4333-8444-555555555555"
        res = self.client.post(
            "/transactions",
            json={
                "uuid": uid,
                "tier": "personal",
                "type": "expense",
                "merchant": "Unit Test Coffee",
                "amount": 125.0,
                "payment_method": "UPI",
                "duplicate_guard_enabled": False,
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "saved")

        sync = self.client.post(
            "/sync/outbox",
            json={
                "items": [
                    {
                        "id": "out-test-1",
                        "uuid": uid,
                        "title": "Unit Test Coffee",
                        "tier": "personal",
                        "type": "expense",
                        "amount": 125.0,
                        "payment_method": "UPI",
                    }
                ]
            },
        )
        self.assertEqual(sync.status_code, 200)
        self.assertEqual(sync.json()["skipped_idempotent"], 1)

    def test_duplicate_guard_and_ml_metrics(self):
        payload = {
            "tier": "msme",
            "type": "expense",
            "merchant": "Duplicate Guard Vendor",
            "amount": 950.0,
            "payment_method": "UPI",
            "duplicate_guard_enabled": True,
        }
        first = self.client.post("/transactions", json=payload)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json()["status"], "saved")

        second = self.client.post("/transactions", json=payload)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json()["status"], "blocked_duplicate")

        metrics = self.client.get("/ml/metrics")
        self.assertEqual(metrics.status_code, 200)
        self.assertGreater(metrics.json()["dataset_rows"], 0)

    def test_teen_request_workflow(self):
        demo = self.client.post("/teen-requests/demo?daily_cap=500")
        self.assertEqual(demo.status_code, 200)
        req_id = demo.json()["request"]["id"]

        decision = self.client.post(
            f"/teen-requests/{req_id}/decision",
            json={"decision": "approved"},
        )
        self.assertEqual(decision.status_code, 200)
        self.assertEqual(decision.json()["request"]["status"], "approved")

    def test_security_headers_ocr_and_high_amount_anomaly(self):
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(health.headers.get("X-Frame-Options"), "DENY")
        self.assertIn("default-src 'none'", health.headers.get("Content-Security-Policy", ""))
        self.assertIn("max-age=", health.headers.get("Strict-Transport-Security", ""))

        bad_ocr = self.client.post("/ml/ocr-receipt", json={"image_base64": "", "tier": "msme"})
        self.assertEqual(bad_ocr.status_code, 422)

        retrain = self.client.post("/ml/retrain")
        self.assertEqual(retrain.status_code, 200)
        self.assertIn("dataset_rows", retrain.json()["metrics"])

        anomaly_tx = self.client.post(
            "/transactions",
            json={
                "tier": "msme",
                "type": "expense",
                "merchant": "High Value Equipment",
                "amount": 18000.0,
                "payment_method": "UPI",
                "duplicate_guard_enabled": False,
            },
        )
        self.assertEqual(anomaly_tx.status_code, 200)
        self.assertEqual(anomaly_tx.json()["status"], "flagged_anomaly")


if __name__ == "__main__":
    unittest.main()
