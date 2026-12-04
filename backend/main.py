"""FastAPI service for ReWorth AI.

All numbers returned here come from models.pipeline (Normal Equation vs
Gradient Descent experiment) and models.resale_pipeline (7-feature Indian
smartphone resale models: Ridge Regression & Random Forest Regressor).
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd

from models.catalogue import catalogue_payload
from models.data import (
    DATASET_LABEL,
    DataValidationError,
    describe_records,
    load_records,
)
from models.pipeline import (
    ALGORITHMS,
    build_model_result,
    predict_price,
    price_curve,
)
from models.resale_data import ResaleDataError
from models.resale_pipeline import (
    RESALE_ALGORITHMS,
    predict_resale,
    resale_data_explorer,
    resale_depreciation_curve,
    train_resale_bundle,
)

from .gemini_client import (
    AIServiceError,
    ask_gemini,
    build_facts,
    configured_model,
    is_configured,
)
from .schemas import (
    AskRequest,
    PredictRequest,
    ResalePredictRequest,
    RetrainRequest,
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

app = FastAPI(
    title="ReWorth AI API",
    version="2.0.0",
    description="AI-powered smartphone resale price prediction platform for the Indian market (INR ₹).",
)

_allowed = os.getenv("ALLOWED_ORIGINS", "*")
origins = [origin.strip() for origin in _allowed.split(",") if origin.strip()] or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _records_payload(frame: pd.DataFrame) -> list[dict[str, float]]:
    return [
        {
            "age": float(row["age"]),
            "storage": float(row["storage"]),
            "price": float(row["price"]),
        }
        for row in frame.to_dict(orient="records")
    ]


def _summary(records=None) -> dict[str, Any]:
    """Build the shared 2-feature linear model result, optionally from temporary records."""
    if records is None:
        return build_model_result()
    return build_model_result(records)


@app.exception_handler(DataValidationError)
async def validation_error_handler(_: Request, exc: DataValidationError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(ResaleDataError)
async def resale_error_handler(_: Request, exc: ResaleDataError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(ValueError)
async def value_error_handler(_: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.get("/")
def root() -> dict[str, Any]:
    return {
        "name": "ReWorth AI",
        "tagline": "Know the Worth. Understand the Value.",
        "version": "2.0.0",
        "currency": "INR",
        "dataset_label": DATASET_LABEL,
        "note": "Illustrative and synthetic benchmark models. Not verified live market valuations.",
    }


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "records": int(len(load_records())),
        "resale_records": int(train_resale_bundle()["summary"]["n_records"]),
        "gemini_configured": is_configured(),
    }


@app.get("/api/test")
def ai_status() -> dict[str, Any]:
    return {
        "gemini_configured": is_configured(),
        "status": "ready" if is_configured() else "unconfigured",
        "model": configured_model(),
        "detail": (
            "Gemini is available."
            if is_configured()
            else "Add GEMINI_API_KEY to the project .env to enable Ask ReWorth."
        ),
    }


# ── Finalized 7-Feature Indian Smartphone Resale Endpoints ─────────────────────


@app.get("/api/catalog")
def catalog() -> dict[str, Any]:
    """Return supported brands, 8 phone models, storage variants, and condition enums."""
    return catalogue_payload()


@app.get("/api/v2/models/summary")
def v2_model_summary() -> dict[str, Any]:
    """Return Ridge Regression & Random Forest metrics, coefficients, and split details."""
    return train_resale_bundle()["summary"]


@app.post("/api/v2/predict")
def v2_predict(payload: ResalePredictRequest) -> dict[str, Any]:
    """Predict INR resale price and factor breakdown from the 7 finalized features."""
    return predict_resale(
        brand=payload.brand,
        model=payload.model,
        storage_gb=payload.storage_gb,
        age_months=payload.age_months,
        physical_condition=payload.physical_condition,
        screen_condition=payload.screen_condition,
        functional_status=payload.functional_status,
        algorithm=payload.algorithm,
    )


@app.get("/api/v2/curve")
def v2_curve(
    brand: str = Query("Apple"),
    model: str = Query("iPhone 15"),
    physical_condition: str = Query("Good"),
    screen_condition: str = Query("No Damage"),
    functional_status: str = Query("Fully Functional"),
    algorithm: str = Query("random_forest"),
    max_months: int = Query(48, ge=12, le=60),
    step_months: int = Query(3, ge=1, le=12),
) -> dict[str, Any]:
    """Return 128 GB and 256 GB resale depreciation curves over age_months."""
    if algorithm not in RESALE_ALGORITHMS:
        raise HTTPException(status_code=400, detail=f"Unknown algorithm: {algorithm}")
    return resale_depreciation_curve(
        brand=brand,
        model=model,
        physical_condition=physical_condition,
        screen_condition=screen_condition,
        functional_status=functional_status,
        algorithm=algorithm,
        max_months=max_months,
        step_months=step_months,
    )


@app.get("/api/v2/data")
def v2_data() -> dict[str, Any]:
    """Return 7-feature synthetic dataset stats, aggregations, and records."""
    return resale_data_explorer()


# ── Preserved 2-Feature Linear Experiment Endpoints ────────────────────────────


@app.get("/api/model/summary")
def model_summary() -> dict[str, Any]:
    result = _summary()
    result["description"] = describe_records(load_records())
    return result


@app.post("/api/predict")
def predict(payload: PredictRequest) -> dict[str, Any]:
    return predict_price(
        payload.age,
        payload.storage,
        algorithm=payload.algorithm,
    )


@app.get("/api/curve")
def curve(
    storage: float = Query(128, gt=0, le=4096),
    algorithm: str = "normal_equation",
    min_age: float = Query(0, ge=0, le=50),
    max_age: float = Query(6, gt=0, le=50),
    steps: int = Query(25, ge=2, le=200),
) -> dict[str, Any]:
    if algorithm not in ALGORITHMS:
        raise HTTPException(status_code=400, detail=f"Unknown algorithm: {algorithm}")
    return price_curve(
        storage=storage,
        min_age=min_age,
        max_age=max_age,
        steps=steps,
        algorithm=algorithm,
    )


@app.get("/api/data")
def data() -> dict[str, Any]:
    frame = load_records()
    return {
        "records": _records_payload(frame),
        "description": describe_records(frame),
    }


@app.post("/api/retrain")
def retrain(payload: RetrainRequest) -> dict[str, Any]:
    records = [item.model_dump() for item in payload.records]
    result = _summary(records)
    result["description"] = describe_records(records)
    result["curves"] = {
        algorithm: price_curve(storage=128, algorithm=algorithm, records=records)
        for algorithm in ALGORITHMS
    }
    return result


@app.post("/api/ask")
def ask(payload: AskRequest) -> dict[str, Any]:
    records = [item.model_dump() for item in payload.records] if payload.records else None
    summary = _summary(records)
    resale_summary = train_resale_bundle()["summary"]

    age = payload.age
    storage = payload.storage
    prediction = None
    if age is not None and storage is not None:
        prediction = predict_price(
            age,
            storage,
            algorithm=payload.algorithm,
            records=records,
        )

    resale_prediction = None
    if (
        payload.brand
        and payload.model
        and payload.storage_gb is not None
        and payload.age_months is not None
        and payload.physical_condition
        and payload.screen_condition
        and payload.functional_status
    ):
        resale_prediction = predict_resale(
            brand=payload.brand,
            model=payload.model,
            storage_gb=payload.storage_gb,
            age_months=payload.age_months,
            physical_condition=payload.physical_condition,
            screen_condition=payload.screen_condition,
            functional_status=payload.functional_status,
            algorithm=payload.resale_algorithm or "random_forest",
        )

    facts = build_facts(
        summary,
        age,
        storage,
        prediction,
        payload.algorithm,
        resale_summary=resale_summary,
        resale_prediction=resale_prediction,
    )
    try:
        answer = ask_gemini(payload.question, facts)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return {
        "answer": answer,
        "grounded": True,
        "dataset_label": resale_summary["dataset_label"]
        if resale_prediction is not None
        else DATASET_LABEL,
        "model": configured_model(),
    }
