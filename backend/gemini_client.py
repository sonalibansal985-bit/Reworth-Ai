"""Gemini assistant for Ask ReWorth.

Every number the model is allowed to mention is supplied by the backend from
the real trained pipelines. The prompt forbids inventing prices, coefficients
or metrics. The API key is read only from the server environment.
"""

from __future__ import annotations

import os
from typing import Any, Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

# Load a project-root .env when the module is imported.
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(_PROJECT_ROOT, ".env"))

DEFAULT_MODEL = "gemini-3.5-flash-lite"
FALLBACK_MODELS = ("gemini-3.8-flash", "gemini-4-hydrogen")
MAX_QUESTION_CHARS = 600


class AIServiceError(Exception):
    """Gemini is unconfigured or temporarily unavailable."""

    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_configured() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def configured_model() -> str:
    return os.getenv("GEMINI_MODEL") or DEFAULT_MODEL


def model_candidates() -> list[str]:
    primary = configured_model()
    return [primary] + [name for name in FALLBACK_MODELS if name != primary]


def _coefficients(block: dict[str, Any]) -> str:
    coefficients = block["coefficients"]
    return (
        f"intercept={coefficients['intercept']:.4f}, "
        f"age={coefficients['age']:.4f}, "
        f"storage={coefficients['storage']:.4f}"
    )


def _metrics(block: dict[str, Any]) -> str:
    metrics = block["metrics"]
    return (
        f"MAE={metrics['mae']:,.2f}, "
        f"MSE={metrics['mse']:,.2f}, "
        f"RMSE={metrics['rmse']:,.2f}"
    )


def build_facts(
    summary: dict[str, Any],
    age: Optional[float] = None,
    storage: Optional[float] = None,
    prediction: Optional[dict[str, Any]] = None,
    algorithm: str = "normal_equation",
    resale_summary: Optional[dict[str, Any]] = None,
    resale_prediction: Optional[dict[str, Any]] = None,
) -> str:
    """Build a compact, grounded fact sheet from real model results only."""
    split = summary["split"]
    lines = [
        f"Data notice: {summary['dataset_label']}",
        f"Dataset: {summary['n_records']} records; "
        f"{split['train_size']} training rows, {split['test_size']} held-out test rows, "
        f"random seed {split['seed']}.",
        "Model formula: Price = intercept + age_coefficient × Age "
        "+ storage_coefficient × Storage.",
        f"Normal Equation coefficients (original units): "
        f"{_coefficients(summary['algorithms']['normal_equation'])}.",
        f"Normal Equation test metrics: {_metrics(summary['algorithms']['normal_equation'])}.",
        f"Gradient Descent coefficients (original units): "
        f"{_coefficients(summary['algorithms']['gradient_descent'])}.",
        f"Gradient Descent test metrics: {_metrics(summary['algorithms']['gradient_descent'])}.",
        "Gradient Descent training: "
        f"{summary['algorithms']['gradient_descent']['training']['iterations_run']} iterations, "
        f"converged={summary['algorithms']['gradient_descent']['training']['converged']}.",
        f"Largest coefficient difference between methods: "
        f"{summary['comparison']['coefficient_max_difference']:.6f}.",
    ]

    if age is not None and storage is not None:
        lines.append(f"User's phone: age={age:g} years, storage={storage:g} GB.")

    if prediction is not None:
        breakdown = prediction["breakdown"]
        lines.extend(
            [
                f"Actual model prediction for this phone using {algorithm}: "
                f"{prediction['predicted_price']:,.2f} (illustrative units).",
                f"Prediction breakdown: intercept {breakdown['base']:,.2f}, "
                f"age effect {breakdown['age_effect']:,.2f}, "
                f"storage effect {breakdown['storage_effect']:,.2f}.",
            ]
        )

    if resale_summary is not None:
        rs = resale_summary["split"]
        ridge_m = resale_summary["algorithms"]["ridge"]["metrics"]
        rf_m = resale_summary["algorithms"]["random_forest"]["metrics"]
        lines.extend(
            [
                f"Indian 7-feature pipeline notice: {resale_summary['dataset_label']}",
                f"Indian dataset: {resale_summary['n_records']} synthetic benchmark rows "
                f"({rs['train_size']} train / {rs['test_size']} held-out test, {rs['cv_folds']}-fold CV on train).",
                "Supported scope: Apple (iPhone 13/14/15), Samsung (Galaxy S22/S23/S24), "
                "OnePlus (OnePlus 11/12) in 128 GB and 256 GB (INR ₹).",
                f"Ridge Regression (alpha={resale_summary['algorithms']['ridge']['training']['alpha']:g}): "
                f"MAE=₹{ridge_m['mae']:,.0f}, RMSE=₹{ridge_m['rmse']:,.0f}, "
                f"R²={ridge_m['r2']:.4f}, CV MAE=₹{ridge_m['cv_mae']:,.0f}.",
                f"Random Forest Regressor: "
                f"MAE=₹{rf_m['mae']:,.0f}, RMSE=₹{rf_m['rmse']:,.0f}, "
                f"R²={rf_m['r2']:.4f}, CV MAE=₹{rf_m['cv_mae']:,.0f}.",
            ]
        )

    if resale_prediction is not None:
        inp = resale_prediction["input"]
        lines.extend(
            [
                f"Selected 7-feature phone: {inp['brand']} {inp['model']} ({inp['storage_gb']} GB), "
                f"age={inp['age_months']:g} months, physical={inp['physical_condition']}, "
                f"screen={inp['screen_condition']}, functional={inp['functional_status']}.",
                f"Catalogue Indian launch price: ₹{resale_prediction['catalogue']['launch_price_inr']:,.0f}.",
                f"Predicted resale ({resale_prediction['algorithm']}): "
                f"₹{resale_prediction['predicted_price_inr']:,.0f} "
                f"(retains {resale_prediction['retention_pct']}% of launch price; "
                f"Ridge=₹{resale_prediction['all_predictions_inr']['ridge']:,.0f}, "
                f"Random Forest=₹{resale_prediction['all_predictions_inr']['random_forest']:,.0f}).",
                "Step-by-step INR breakdown: "
                + "; ".join(
                    f"{step['label']}: ₹{step['delta_inr']:+,.0f}"
                    if not step["is_base"]
                    else f"{step['label']}: ₹{step['delta_inr']:,.0f}"
                    for step in resale_prediction["explanation"]["contributions"]
                ),
            ]
        )

    return "\n".join(lines)


def build_prompt(question: str, facts: str) -> str:
    """Pure prompt builder — testable without calling Gemini."""
    return f"""You are Ask ReWorth, the assistant inside ReWorth AI, a machine learning
platform for estimating smartphone resale value in India (INR ₹) and demonstrating
regression algorithms.

STRICT RULES:
- Answer using ONLY the facts below, which come from the actual trained pipelines.
- Never invent, guess, round beyond provided precision, or calculate a new price, coefficient or metric.
- If a requested number is not in the facts, say you do not have that value and
  suggest the relevant page (Valuation, Model Arena, Time Machine or Data Playground).
- Always remind the user briefly that the current datasets are illustrative / synthetic
  benchmark data (not verified live market transactions) whenever discussing prices.
- Explain in plain English, in at most 160 words, without headings or bullet lists.

FACTS FROM THE BACKEND:
{facts}

QUESTION: {question}

ANSWER:"""


def ask_gemini(question: str, facts: str) -> str:
    """Call Gemini with grounded facts; raise AIServiceError on failure."""
    question = question.strip()[:MAX_QUESTION_CHARS]
    if not question:
        raise AIServiceError("A question is required.", status_code=400)
    if not is_configured():
        raise AIServiceError(
            "Gemini is not configured. Add GEMINI_API_KEY to the project .env file."
        )

    prompt = build_prompt(question, facts)
    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
    failures: list[str] = []

    for model in model_candidates():
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0,
                    max_output_tokens=400,
                ),
            )
            text = (response.text or "").strip()
            if text:
                return text
            failures.append(f"{model}: empty response")
        except Exception as exc:  # noqa: BLE001 - SDK errors vary by version
            failures.append(f"{model}: {type(exc).__name__}")

    raise AIServiceError(
        "Gemini is currently unavailable (" + "; ".join(failures) + "). "
        "The rest of ReWorth AI still works."
    )
