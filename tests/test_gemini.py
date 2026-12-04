"""Tests for Gemini prompt grounding (no network calls)."""

import os
import unittest
from unittest.mock import patch

from backend.gemini_client import (
    AIServiceError,
    ask_gemini,
    build_facts,
    build_prompt,
    is_configured,
)
from models.pipeline import build_model_result, predict_price


class GeminiTests(unittest.TestCase):
    def setUp(self):
        self.summary = build_model_result()
        self.prediction = predict_price(2, 128)

    def test_facts_contain_only_real_model_numbers(self):
        facts = build_facts(self.summary, 2, 128, self.prediction)
        self.assertIn("not verified market prices", facts)
        self.assertIn("Normal Equation coefficients", facts)
        self.assertIn("Gradient Descent test metrics", facts)
        self.assertIn("age=2 years, storage=128 GB", facts)
        expected_price = f"{self.prediction['predicted_price']:,.2f}"
        self.assertIn(expected_price, facts)
        self.assertIn("9 training rows, 3 held-out test rows", facts)

    def test_prompt_forbids_invented_numbers(self):
        prompt = build_prompt("Why this price?", "example facts")
        self.assertIn("Never invent", prompt)
        self.assertIn("example facts", prompt)
        self.assertIn("Why this price?", prompt)

    def test_facts_include_resale_context_when_provided(self):
        facts = build_facts(
            self.summary,
            resale_summary={
                "dataset_label": "Synthetic Indian market benchmark data",
                "n_records": 480,
                "split": {"train_size": 384, "test_size": 96, "cv_folds": 5},
                "algorithms": {
                    "ridge": {
                        "metrics": {"mae": 1800.0, "rmse": 2400.0, "r2": 0.94, "cv_mae": 1850.0},
                        "training": {"alpha": 1.0},
                    },
                    "random_forest": {
                        "metrics": {"mae": 1400.0, "rmse": 1950.0, "r2": 0.96, "cv_mae": 1500.0},
                    },
                },
            },
        )
        self.assertIn("Ridge Regression", facts)
        self.assertIn("Random Forest Regressor", facts)
        self.assertIn("CV MAE", facts)

    @patch.dict(os.environ, {"GEMINI_API_KEY": ""})
    def test_missing_key_raises_clean_error(self):
        self.assertFalse(is_configured())
        with self.assertRaises(AIServiceError) as context:
            ask_gemini("Hello", "facts")
        self.assertEqual(context.exception.status_code, 503)

    @patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"})
    def test_empty_question_is_rejected(self):
        with self.assertRaises(AIServiceError) as context:
            ask_gemini("   ", "facts")
        self.assertEqual(context.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
