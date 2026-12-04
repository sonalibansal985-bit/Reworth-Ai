"""Request validation models for the ReWorth AI API."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

Algorithm = Literal["normal_equation", "gradient_descent"]
ResaleAlgorithm = Literal["ridge", "random_forest"]
BrandName = Literal["Apple", "Samsung", "OnePlus"]
PhysicalCondition = Literal["Like New", "Good", "Fair", "Poor"]
ScreenCondition = Literal["No Damage", "Minor Scratches", "Cracked"]
FunctionalStatus = Literal["Fully Functional", "Minor Issues", "Major Issues"]


class PhoneRecord(BaseModel):
    """One illustrative phone-sale record used by the Data Playground."""

    age: float = Field(ge=0, le=50, description="Phone age in years")
    storage: float = Field(gt=0, le=4096, description="Storage in GB")
    price: float = Field(gt=0, description="Illustrative resale price")


class PredictRequest(BaseModel):
    age: float = Field(ge=0, le=50)
    storage: float = Field(gt=0, le=4096)
    algorithm: Algorithm = "normal_equation"


class ResalePredictRequest(BaseModel):
    """Finalized 7-feature Indian smartphone resale prediction request."""

    brand: BrandName
    model: str = Field(min_length=2, max_length=60)
    storage_gb: Literal[128, 256]
    age_months: float = Field(ge=0, le=60)
    physical_condition: PhysicalCondition
    screen_condition: ScreenCondition
    functional_status: FunctionalStatus
    algorithm: ResaleAlgorithm = "random_forest"


class RetrainRequest(BaseModel):
    records: list[PhoneRecord] = Field(
        min_length=4, description="Temporary dataset used for this request only"
    )


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=600)
    algorithm: Algorithm = "normal_equation"
    age: Optional[float] = Field(default=None, ge=0, le=50)
    storage: Optional[float] = Field(default=None, gt=0, le=4096)
    # Optional temporary dataset from the Data Playground.
    records: Optional[list[PhoneRecord]] = None
    # Optional 7-feature Indian market context.
    resale_algorithm: Optional[ResaleAlgorithm] = None
    brand: Optional[BrandName] = None
    model: Optional[str] = None
    storage_gb: Optional[Literal[128, 256]] = None
    age_months: Optional[float] = Field(default=None, ge=0, le=60)
    physical_condition: Optional[PhysicalCondition] = None
    screen_condition: Optional[ScreenCondition] = None
    functional_status: Optional[FunctionalStatus] = None
