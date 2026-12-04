"""Tests for the shared pipeline used by all pages and endpoints."""

import unittest

import numpy as np

from models.data import DATASET_LABEL, DataValidationError, load_records
from models.metrics import all_metrics
from models.pipeline import (
    ALGORITHMS,
    build_model_result,
    predict_price,
    price_curve,
)


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.result = build_model_result()

    def test_both_algorithms_use_the_same_split_and_test_data(self):
        split = self.result["split"]
        self.assertEqual(
            split["train_size"] + split["test_size"], self.result["n_records"]
        )
        self.assertEqual(len(split["test_actual"]), split["test_size"])
        self.assertEqual(len(split["test_features"]), split["test_size"])

        for algorithm in ALGORITHMS:
            with self.subTest(algorithm=algorithm):
                predictions = self.result["algorithms"][algorithm]["test_predictions"]
                self.assertEqual(len(predictions), split["test_size"])
                expected = all_metrics(split["test_actual"], predictions)
                actual = self.result["algorithms"][algorithm]["metrics"]
                for name, value in expected.items():
                    self.assertAlmostEqual(actual[name], value, places=12)

    def test_algorithms_agree_closely(self):
        comparison = self.result["comparison"]
        self.assertLess(comparison["coefficient_max_difference"], 1e-2)
        self.assertLess(comparison["mae_difference"], 1e-2)

    def test_dataset_is_labelled_as_illustrative(self):
        self.assertIn("Illustrative", self.result["dataset_label"])
        self.assertIn("not verified", self.result["dataset_label"])
        self.assertEqual(predict_price(2, 128)["dataset_label"], DATASET_LABEL)
        self.assertEqual(
            price_curve(128)["dataset_label"], self.result["dataset_label"]
        )

    def test_prediction_comes_from_coefficients(self):
        prediction = predict_price(2, 128)
        coefficients = prediction["coefficients"]
        expected = (
            coefficients["intercept"]
            + coefficients["age"] * 2
            + coefficients["storage"] * 128
        )
        self.assertAlmostEqual(prediction["predicted_price"], expected, places=9)
        self.assertAlmostEqual(
            sum(prediction["breakdown"].values()),
            prediction["predicted_price"],
            places=9,
        )

    def test_both_algorithms_can_predict(self):
        for algorithm in ALGORITHMS:
            with self.subTest(algorithm=algorithm):
                prediction = predict_price(2, 128, algorithm=algorithm)
                self.assertEqual(prediction["algorithm"], algorithm)
                self.assertGreater(prediction["predicted_price"], 0)

    def test_price_curve_comes_from_the_model(self):
        curve = price_curve(128, min_age=0, max_age=6, steps=13)
        self.assertEqual(len(curve["ages"]), 13)
        self.assertEqual(len(curve["prices"]), 13)
        coefficients = curve["coefficients"]
        expected = [
            coefficients["intercept"]
            + coefficients["age"] * age
            + coefficients["storage"] * 128
            for age in curve["ages"]
        ]
        np.testing.assert_allclose(curve["prices"], expected, atol=1e-9)
        self.assertLess(curve["prices"][-1], curve["prices"][0])

    def test_custom_records_change_the_model(self):
        records = [
            {"age": age, "storage": storage, "price": 5000 + 100 * age + 20 * storage}
            for age in (1, 2, 3, 4)
            for storage in (64, 128, 256)
        ]
        result = build_model_result(records)
        self.assertEqual(result["n_records"], len(records))
        self.assertNotAlmostEqual(
            result["algorithms"]["normal_equation"]["coefficients"]["age"],
            self.result["algorithms"]["normal_equation"]["coefficients"]["age"],
            places=1,
        )
        # Hand-built data follows its formula exactly, so error should vanish.
        self.assertAlmostEqual(
            result["algorithms"]["normal_equation"]["metrics"]["rmse"], 0.0, places=6
        )

    def test_invalid_records_are_rejected(self):
        with self.assertRaises(DataValidationError):
            build_model_result([{"age": 1, "storage": 0, "price": 100}] * 4)
        with self.assertRaises(DataValidationError):
            build_model_result([{"age": 1, "price": 100}] * 4)

    def test_unknown_algorithm_is_rejected(self):
        with self.assertRaises(ValueError):
            predict_price(2, 128, algorithm="magic")

    def test_bundled_dataset_is_unchanged(self):
        self.assertEqual(len(load_records()), 12)


if __name__ == "__main__":
    unittest.main()
