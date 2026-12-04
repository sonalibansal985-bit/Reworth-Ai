"""Tests for the finalized 7-feature Indian smartphone resale pipeline and API."""

import unittest

from fastapi.testclient import TestClient

from backend.main import app
from models.catalogue import BRANDS, PHONE_CATALOGUE, catalogue_payload
from models.resale_data import (
    PROVENANCE_COLUMN,
    SYNTHETIC_DATA_PATH,
    ResaleDataError,
    load_resale_dataset,
)
from models.resale_pipeline import (
    RESALE_ALGORITHMS,
    predict_resale,
    resale_data_explorer,
    resale_depreciation_curve,
    train_resale_bundle,
)


class ResalePipelineTests(unittest.TestCase):
    def test_catalogue_matches_finalized_scope(self):
        payload = catalogue_payload()
        self.assertEqual(tuple(payload["brands"]), ("Apple", "Samsung", "OnePlus"))
        self.assertEqual(len(payload["models"]), 8)
        self.assertEqual(tuple(payload["storage_options"]), (128, 256))
        self.assertEqual(payload["currency"], "INR")
        for spec in PHONE_CATALOGUE:
            self.assertIn(128, spec.launch_prices_inr)
            self.assertIn(256, spec.launch_prices_inr)

    def test_synthetic_dataset_is_explicitly_labeled_and_separated(self):
        df, label = load_resale_dataset("synthetic")
        self.assertIn("Synthetic", label)
        self.assertTrue((df[PROVENANCE_COLUMN] == "synthetic").all())
        self.assertTrue(SYNTHETIC_DATA_PATH.exists())
        with self.assertRaises(ResaleDataError):
            load_resale_dataset("genuine")

    def test_both_models_evaluate_on_shared_split_with_cv_and_r2(self):
        bundle = train_resale_bundle()
        summary = bundle["summary"]
        split = summary["split"]
        self.assertEqual(split["train_size"] + split["test_size"], summary["n_records"])
        self.assertEqual(split["cv_folds"], 5)

        for alg in RESALE_ALGORITHMS:
            metrics = summary["algorithms"][alg]["metrics"]
            for metric_name in ("mae", "rmse", "r2", "cv_mae"):
                self.assertIn(metric_name, metrics)
            self.assertGreater(metrics["r2"], 0.70)
            self.assertGreater(metrics["mae"], 0.0)
            self.assertGreater(metrics["cv_mae"], 0.0)

    def test_predict_resale_monotone_degradation_and_explanation(self):
        mint = predict_resale(
            brand="Apple",
            model="iPhone 15",
            storage_gb=128,
            age_months=6,
            physical_condition="Like New",
            screen_condition="No Damage",
            functional_status="Fully Functional",
            algorithm="random_forest",
        )
        damaged = predict_resale(
            brand="Apple",
            model="iPhone 15",
            storage_gb=128,
            age_months=24,
            physical_condition="Poor",
            screen_condition="Cracked",
            functional_status="Major Issues",
            algorithm="random_forest",
        )
        self.assertGreater(mint["predicted_price_inr"], damaged["predicted_price_inr"])
        steps = mint["explanation"]["contributions"]
        self.assertAlmostEqual(
            sum(item["delta_inr"] for item in steps),
            mint["predicted_price_inr"],
            places=1,
        )

    def test_depreciation_curve_and_explorer(self):
        curve = resale_depreciation_curve(brand="Samsung", model="Galaxy S24")
        self.assertEqual(curve["months"][0], 0)
        self.assertEqual(curve["months"][-1], 48)
        self.assertGreater(curve["series"]["256"][0], curve["series"]["128"][-1])

        explorer = resale_data_explorer()
        self.assertEqual(len(explorer["by_model"]), 8)
        self.assertEqual(explorer["data_source"], "synthetic")


class ResaleAPITests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_catalog_and_v2_endpoints(self):
        cat = self.client.get("/api/catalog")
        self.assertEqual(cat.status_code, 200)
        self.assertEqual(tuple(cat.json()["brands"]), BRANDS)

        summary = self.client.get("/api/v2/models/summary")
        self.assertEqual(summary.status_code, 200)
        self.assertIn("ridge", summary.json()["algorithms"])
        self.assertIn("random_forest", summary.json()["algorithms"])

        pred = self.client.post(
            "/api/v2/predict",
            json={
                "brand": "OnePlus",
                "model": "OnePlus 12",
                "storage_gb": 256,
                "age_months": 10,
                "physical_condition": "Good",
                "screen_condition": "No Damage",
                "functional_status": "Fully Functional",
                "algorithm": "ridge",
            },
        )
        self.assertEqual(pred.status_code, 200)
        self.assertEqual(pred.json()["currency"], "INR")
        self.assertGreater(pred.json()["predicted_price_inr"], 0)

        curve = self.client.get("/api/v2/curve?brand=Apple&model=iPhone%2014")
        self.assertEqual(curve.status_code, 200)
        self.assertIn("128", curve.json()["series"])
        self.assertIn("256", curve.json()["series"])

        data = self.client.get("/api/v2/data")
        self.assertEqual(data.status_code, 200)
        self.assertEqual(data.json()["data_source"], "synthetic")

    def test_rejects_mismatched_brand_and_model(self):
        bad = self.client.post(
            "/api/v2/predict",
            json={
                "brand": "Apple",
                "model": "Galaxy S24",
                "storage_gb": 128,
                "age_months": 12,
                "physical_condition": "Good",
                "screen_condition": "No Damage",
                "functional_status": "Fully Functional",
            },
        )
        self.assertEqual(bad.status_code, 400)


if __name__ == "__main__":
    unittest.main()
