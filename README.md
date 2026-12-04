# ReWorth AI

**Know the Worth. Understand the Value.**

An explainable smartphone resale price prediction platform for the Indian market (**INR ₹**), built with React, Tailwind CSS, Chart.js, FastAPI, scikit-learn, NumPy, and Pandas.

ReWorth AI pairs two complementary ML workflows:
1. **Finalized 7-Feature Indian Smartphone Resale Pipeline** (`Ridge Regression` vs. `Random Forest Regressor`) covering **Apple** (`iPhone 13`, `iPhone 14`, `iPhone 15`), **Samsung** (`Galaxy S22`, `Galaxy S23`, `Galaxy S24`), and **OnePlus** (`OnePlus 11`, `OnePlus 12`) in **128 GB** and **256 GB** storage variants.
2. **Foundational Linear Regression Experiment** (`Normal Equation` vs. `Gradient Descent`, implemented from scratch with NumPy) preserved in **Model Arena** and **Data Playground**.

> **Data Provenance Notice:**
> - `data/synthetic_resale_india.csv` (480 rows, tagged `data_source=synthetic`) contains **synthetic benchmark records** separated strictly from genuine market observations.
> - `data/phone_sales.csv` contains **12 illustrative records** for the linear regression comparison.
> - Genuine market observations (when collected) belong separately in `data/genuine_resale_observations.csv`.

---

## Project layout

```text
.
├── data/
│   ├── phone_sales.csv                 # 12 illustrative records (preserved)
│   └── synthetic_resale_india.csv      # 480 synthetic Indian resale benchmark records
├── notebooks/exploration.ipynb         # initial Pandas exploration (preserved)
├── models/
│   ├── catalogue.py                    # 3 brands, 8 models, 128/256 GB launch prices (INR)
│   ├── resale_data.py                  # synthetic vs. genuine dataset validation & loader
│   ├── resale_pipeline.py              # leak-free Ridge & Random Forest pipelines + CV/R²
│   ├── data.py                         # preserved 2-feature loader & split
│   ├── normal_equation.py              # preserved closed-form NumPy solver
│   ├── gradient_descent.py             # preserved scaled batch gradient descent
│   ├── metrics.py                      # MAE, MSE, RMSE, R²
│   └── pipeline.py                     # preserved 2-feature linear pipeline
├── backend/
│   ├── main.py                         # FastAPI routes (v1 preserved + v2 7-feature API)
│   ├── schemas.py                      # Pydantic request validation
│   └── gemini_client.py                # grounded Gemini prompt builder
├── frontend/                           # React + Vite + Tailwind (Emerald Green theme)
│   ├── public/images/                  # local studio smartphone imagery
│   └── src/{pages,components,lib}
├── tests/                              # unittest suite (ML, API, Gemini grounding)
├── requirements.txt
├── .env.example
└── .gitignore
```

## Run locally

Backend (`http://localhost:8001`):

```bash
source .venv/bin/activate
uvicorn backend.main:app --reload --port 8001
```

Frontend (`http://localhost:5173`, proxies `/api` to `8001`):

```bash
cd frontend
npm run dev
```

## Tests

```bash
source .venv/bin/activate
python -m unittest discover -s tests -v
```
