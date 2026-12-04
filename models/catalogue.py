"""Phone catalogue metadata for the finalized Indian smartphone scope.

This module defines the 3 supported brands, 8 phone models, 128 GB / 256 GB
storage variants, deterministic Indian launch prices (INR), and local product
imagery paths. Catalogue launch prices are static reference attributes (never
derived from resale targets, so using them causes zero target leakage).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

BRANDS: tuple[str, ...] = ("Apple", "Samsung", "OnePlus")
STORAGE_OPTIONS: tuple[int, ...] = (128, 256)

PHYSICAL_CONDITIONS: tuple[str, ...] = ("Like New", "Good", "Fair", "Poor")
SCREEN_CONDITIONS: tuple[str, ...] = ("No Damage", "Minor Scratches", "Cracked")
FUNCTIONAL_STATUSES: tuple[str, ...] = (
    "Fully Functional",
    "Minor Issues",
    "Major Issues",
)


@dataclass(frozen=True)
class PhoneSpec:
    brand: str
    model: str
    release_year: int
    launch_prices_inr: dict[int, int]
    image: str
    tagline: str
    annual_retention: float

    def launch_price(self, storage_gb: int) -> int:
        if storage_gb not in self.launch_prices_inr:
            raise ValueError(
                f"Unsupported storage {storage_gb} GB for {self.brand} {self.model}."
            )
        return self.launch_prices_inr[storage_gb]

    def to_dict(self) -> dict[str, Any]:
        return {
            "brand": self.brand,
            "model": self.model,
            "release_year": self.release_year,
            "storage_options": list(self.launch_prices_inr.keys()),
            "launch_prices_inr": dict(self.launch_prices_inr),
            "image": self.image,
            "tagline": self.tagline,
        }


PHONE_CATALOGUE: tuple[PhoneSpec, ...] = (
    PhoneSpec(
        brand="Apple",
        model="iPhone 13",
        release_year=2021,
        launch_prices_inr={128: 69900, 256: 79900},
        image="/images/phones/apple-iphone.png",
        tagline="A15 Bionic · 6.1\" Super Retina XDR · Dual 12MP",
        annual_retention=0.73,
    ),
    PhoneSpec(
        brand="Apple",
        model="iPhone 14",
        release_year=2022,
        launch_prices_inr={128: 79900, 256: 89900},
        image="/images/phones/apple-iphone.png",
        tagline="A15 Bionic · Photonic Engine · Crash Detection",
        annual_retention=0.76,
    ),
    PhoneSpec(
        brand="Apple",
        model="iPhone 15",
        release_year=2023,
        launch_prices_inr={128: 79900, 256: 89900},
        image="/images/phones/apple-iphone.png",
        tagline="A16 Bionic · Dynamic Island · 48MP · USB-C",
        annual_retention=0.80,
    ),
    PhoneSpec(
        brand="Samsung",
        model="Galaxy S22",
        release_year=2022,
        launch_prices_inr={128: 72999, 256: 76999},
        image="/images/phones/samsung-galaxy.png",
        tagline="Snapdragon 8 Gen 1 · Dynamic AMOLED 2X · 50MP",
        annual_retention=0.58,
    ),
    PhoneSpec(
        brand="Samsung",
        model="Galaxy S23",
        release_year=2023,
        launch_prices_inr={128: 74999, 256: 79999},
        image="/images/phones/samsung-galaxy.png",
        tagline="Snapdragon 8 Gen 2 · Armor Aluminum · 50MP",
        annual_retention=0.64,
    ),
    PhoneSpec(
        brand="Samsung",
        model="Galaxy S24",
        release_year=2024,
        launch_prices_inr={128: 74999, 256: 79999},
        image="/images/phones/samsung-galaxy.png",
        tagline="Galaxy AI · LTPO 120Hz AMOLED · 50MP",
        annual_retention=0.70,
    ),
    PhoneSpec(
        brand="OnePlus",
        model="OnePlus 11",
        release_year=2023,
        launch_prices_inr={128: 56999, 256: 61999},
        image="/images/phones/oneplus-flagship.png",
        tagline="Snapdragon 8 Gen 2 · Hasselblad 50MP · 100W",
        annual_retention=0.59,
    ),
    PhoneSpec(
        brand="OnePlus",
        model="OnePlus 12",
        release_year=2024,
        launch_prices_inr={128: 64999, 256: 69999},
        image="/images/phones/oneplus-flagship.png",
        tagline="Snapdragon 8 Gen 3 · Hasselblad 64MP · 5400mAh",
        annual_retention=0.65,
    ),
)

MODEL_INDEX: dict[str, PhoneSpec] = {spec.model: spec for spec in PHONE_CATALOGUE}


def get_spec(model: str) -> PhoneSpec:
    if model not in MODEL_INDEX:
        raise ValueError(f"Unsupported phone model: {model}")
    return MODEL_INDEX[model]


def models_for_brand(brand: str) -> list[PhoneSpec]:
    return [spec for spec in PHONE_CATALOGUE if spec.brand == brand]


def validate_phone_selection(
    brand: str,
    model: str,
    storage_gb: int,
    age_months: float,
    physical_condition: str,
    screen_condition: str,
    functional_status: str,
) -> PhoneSpec:
    """Validate all 7 user inputs against the finalized scope."""
    if brand not in BRANDS:
        raise ValueError(f"Unsupported brand '{brand}'. Choose from {BRANDS}.")
    spec = get_spec(model)
    if spec.brand != brand:
        raise ValueError(f"Model '{model}' belongs to {spec.brand}, not {brand}.")
    if int(storage_gb) not in spec.launch_prices_inr:
        raise ValueError(
            f"Unsupported storage {storage_gb} GB for {model}. Choose from {list(spec.launch_prices_inr)}."
        )
    if age_months < 0 or age_months > 60:
        raise ValueError("age_months must be between 0 and 60.")
    if physical_condition not in PHYSICAL_CONDITIONS:
        raise ValueError(f"Invalid physical_condition: {physical_condition}")
    if screen_condition not in SCREEN_CONDITIONS:
        raise ValueError(f"Invalid screen_condition: {screen_condition}")
    if functional_status not in FUNCTIONAL_STATUSES:
        raise ValueError(f"Invalid functional_status: {functional_status}")
    return spec


def catalogue_payload() -> dict[str, Any]:
    return {
        "brands": list(BRANDS),
        "storage_options": list(STORAGE_OPTIONS),
        "physical_conditions": list(PHYSICAL_CONDITIONS),
        "screen_conditions": list(SCREEN_CONDITIONS),
        "functional_statuses": list(FUNCTIONAL_STATUSES),
        "models": [spec.to_dict() for spec in PHONE_CATALOGUE],
        "currency": "INR",
        "currency_symbol": "₹",
    }
