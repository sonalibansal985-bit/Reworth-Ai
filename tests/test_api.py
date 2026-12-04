"""API tests using FastAPI's TestClient."""

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from models.data import DATASET_LABEL, load_records
from models.pipeline import build_model_result, predict_price


class APITests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_root_health_and_ai_status(self):
        root = self.client.get("/").json()
        self.assertEqual(root["tagline"], "Know the Worth. Understand the Value.")
        self.assertEqual(root["dataset_label"], DATASET_LABEL)
        self.assertIn("illustrative", root["note"].lower())

        health = self.client.get("/health").json()
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["records"], 12)

        status = self.client.get("/api/test").json()
        self.assertIn(status["status"], ("ready", "unconfigured"))

    def test_model_summary_matches_pipeline(self):
        response = self.client.get("/api/model/summary")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        expected = build_model_result()
        self.assertEqual(data["n_records"], expected["n_records"])
        self.assertEqual(data["dataset_label"], DATASET_LABEL)
        for algorithm in ("normal_equation", "gradient_descent"):
            for key in ("intercept", "age", "storage"):
                self.assertAlmostEqual(
                    data["algorithms"][algorithm]["coefficients"][key],
                    expected["algorithms"][algorithm]["coefficients"][key],
                    places=9,
                )

    def test_predict_defaults_to_normal_equation(self):
        response = self.client.post("/api/predict", json={"age": 2, "storage": 128})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["algorithm"], "normal_equation")
        self.assertAlmostEqual(
            data["predicted_price"], predict_price(2, 128)["predicted_price"], places=6
        )
        self.assertAlmostEqual(
            sum(data["breakdown"].values()), data["predicted_price"], places=6
        )

    def test_predict_both_algorithms(self):
        for algorithm in ("normal_equation", "gradient_descent"):
            with self.subTest(algorithm=algorithm):
                response = self.client.post(
                    "/api/predict",
                    json={"age": 3, "storage": 256, "algorithm": algorithm},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["algorithm"], algorithm)
                self.assertGreater(response.json()["predicted_price"], 0)

    def test_predict_rejects_invalid_input(self):
        self.assertEqual(
            self.client.post("/api/predict", json={"age": -1, "storage": 128}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                "/api/predict",
                json={"age": 2, "storage": 128, "algorithm": "magic"},
            ).status_code,
            422,
        )

    def test_curve_endpoint(self):
        response = self.client.get(
            "/api/curve?storage=128&algorithm=normal_equation&min_age=0&max_age=6&steps=13"
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data["ages"]), 13)
        self.assertEqual(len(data["prices"]), 13)
        self.assertGreater(data["prices"][0], data["prices"][-1])
        self.assertEqual(
            self.client.get("/api/curve?algorithm=unknown").status_code, 400
        )

    def test_data_endpoint(self):
        data = self.client.get("/api/data").json()
        self.assertEqual(len(data["records"]), 12)
        self.assertEqual(data["description"]["count"], 12)
        self.assertEqual(data["records"][0], {"age": 1.0, "storage": 64.0, "price": 22000.0})

    def test_retrain_is_stateless(self):
        original = self.client.get("/api/data").json()["records"]
        original_intercept = self.client.get("/api/model/summary").json()["algorithms"][
            "normal_equation"
        ]["coefficients"]["intercept"]

        # Shift every row so a training row is definitely affected.
        modified = [
            {**record, "price": record["price"] + 1000} for record in original
        ]
        response = self.client.post("/api/retrain", json={"records": modified})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertNotEqual(
            data["algorithms"]["normal_equation"]["coefficients"]["intercept"],
            original_intercept,
        )
        self.assertIn("normal_equation", data["curves"])
        self.assertEqual(len(data["curves"]["normal_equation"]["prices"]), 25)

        # Original dataset must be untouched by the temporary retrain.
        self.assertEqual(self.client.get("/api/data").json()["records"], original)
        self.assertEqual(len(load_records()), 12)

    def test_retrain_rejects_invalid_records(self):
        response = self.client.post(
            "/api/retrain", json={"records": [{"age": 1, "storage": 0, "price": 5}] * 4}
        )
        self.assertEqual(response.status_code, 422)

    @patch.dict(os.environ, {"GEMINI_API_KEY": ""})
    def test_ask_degrades_gracefully_without_key(self):
        response = self.client.post("/api/ask", json={"question": "Why this price?"})
        self.assertEqual(response.status_code, 503)
        self.assertIn("GEMINI_API_KEY", response.json()["detail"])
        # The rest of the API still works.
        self.assertEqual(self.client.get("/health").status_code, 200)

    def test_no_api_secret_is_exposed(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": "super-secret-test-key"}):
            for path in ("/", "/health", "/api/test"):
                self.assertNotIn(
                    "super-secret-test-key", self.client.get(path).text
                )


if __name__ == "__main__":
    unittest.main()
