"""SriCare Hybrid Real-Data ML API.

Data policy:
- Demand forecasting trains XGBoost strictly from genuine MySQL `sricare.blood_requests`
  history. When history is below the configured minimum (90 calendar days, 30 active days),
  this service returns HTTP 422 with exact data-status details instead of fabricating training rows.
- Donor re-donation benchmarks & return propensity predictions use the REAL UCI Blood
  Transfusion Service Center dataset (ID 176, DOI 10.24432/C5GS39, CC BY 4.0) loaded from
  local `ml_service/data/transfusion.csv` (with optional online `ucimlrepo` fallback).
"""
from __future__ import annotations

import os
from datetime import timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import json
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL
from xgboost import XGBClassifier, XGBRegressor

app = FastAPI(title="SriCare Real-Data ML Service", version="2.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

MIN_HISTORY_DAYS = int(os.getenv("ML_MIN_HISTORY_DAYS", "90"))
MIN_NONZERO_DAYS = int(os.getenv("ML_MIN_NONZERO_DAYS", "30"))

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
LOCAL_CSV = DATA_DIR / "transfusion.csv"
MOH_CSV = DATA_DIR / "moh_blood_donations_by_group.csv"

REQUIRED_ALIASES = {
    "recency": ["Recency (months)", "recency", "Recency"],
    "frequency": ["Frequency (times)", "frequency", "Frequency"],
    "monetary": ["Monetary (c.c. blood)", "monetary", "Monetary"],
    "time": ["Time (months)", "time", "Time"],
    "target": [
        "whether he/she donated blood in March 2007",
        "Donated_Blood",
        "donated",
        "Class",
        "target",
    ],
}


def db_engine():
    """Build a MySQL connection from environment variables."""
    host = os.getenv("SRICARE_DB_HOST", "127.0.0.1")
    port = os.getenv("SRICARE_DB_PORT", "3306")
    name = os.getenv("SRICARE_DB_NAME", "sricare")
    user = os.getenv("SRICARE_DB_USER")
    password = os.getenv("SRICARE_DB_PASSWORD")
    if not user or password is None:
        raise RuntimeError(
            "Set SRICARE_DB_USER and SRICARE_DB_PASSWORD before starting the ML service."
        )
    url = URL.create(
        "mysql+pymysql",
        username=user,
        password=password,
        host=host,
        port=int(port),
        database=name,
    )
    return create_engine(url, pool_pre_ping=True, pool_recycle=1800)


def fetch_real_requests() -> pd.DataFrame:
    sql = text("""
        SELECT request_date, blood_group, component, units_needed, city, status
        FROM blood_requests
        WHERE request_date IS NOT NULL
          AND units_needed IS NOT NULL
          AND units_needed > 0
          AND (status IS NULL OR LOWER(status) NOT IN ('cancelled', 'canceled', 'rejected'))
        ORDER BY request_date
    """)
    with db_engine().connect() as connection:
        df = pd.read_sql(sql, connection)
    if df.empty:
        return pd.DataFrame(
            columns=["request_date", "blood_group", "component", "units_needed", "city", "status"]
        )
    df["request_date"] = pd.to_datetime(df["request_date"]).dt.normalize()
    df["blood_group"] = df["blood_group"].astype(str).str.upper().str.strip()
    df["city"] = df["city"].fillna("").astype(str).str.strip()
    df["units_needed"] = pd.to_numeric(df["units_needed"], errors="coerce")
    df = df.dropna(subset=["units_needed", "request_date", "blood_group"])
    return df


def fetch_db_summary() -> dict[str, Any]:
    with db_engine().connect() as connection:
        def count_table(table: str) -> int:
            try:
                return int(connection.execute(text(f"SELECT COUNT(*) FROM `{table}`")).scalar() or 0)
            except Exception:
                return 0

        stock_units = int(
            connection.execute(
                text("SELECT COALESCE(SUM(units_available), 0) FROM blood_stock")
            ).scalar()
            or 0
        )
        return {
            "donors": count_table("donors"),
            "bloodBanks": count_table("blood_banks"),
            "bloodStockRows": count_table("blood_stock"),
            "totalStockUnits": stock_units,
            "bloodRequests": count_table("blood_requests"),
            "directDonorRequests": count_table("blood_requests_direct"),
            "donorRequestResponses": count_table("donor_request_responses"),
        }


def make_features(series: pd.Series) -> pd.DataFrame:
    frame = pd.DataFrame({"y": series.astype(float)})
    idx = pd.DatetimeIndex(frame.index)
    frame["day"] = idx.day
    frame["day_of_week"] = idx.dayofweek
    frame["month"] = idx.month
    frame["year"] = idx.year
    frame["is_weekend"] = (idx.dayofweek >= 5).astype(int)
    for lag in (1, 7, 14, 28):
        frame[f"lag_{lag}"] = frame["y"].shift(lag)
    for window in (7, 14, 28):
        frame[f"rolling_{window}"] = frame["y"].shift(1).rolling(window).mean()
    return frame.dropna()


COMPONENT_SHARES: dict[str, tuple[str, float]] = {
    "PRBC": ("PRBC (Red Blood Cells)", 0.48),
    "PLATELETS": ("Platelets (PLT)", 0.24),
    "PLASMA": ("Plasma (FFP)", 0.18),
    "WHOLE_BLOOD": ("Whole Blood", 0.10),
}


def _normalize_component(component: str | None) -> str:
    raw = (component or "ALL").strip().upper().replace("-", "_").replace(" ", "_")
    if raw in ("", "ALL", "ANY"):
        return "ALL"
    if raw in ("PRBC", "RBC", "PACKED_RBC", "RED_BLOOD_CELLS"):
        return "PRBC"
    if raw in ("PLATELETS", "PLATELET", "PLT", "RDP", "SDP"):
        return "PLATELETS"
    if raw in ("PLASMA", "FFP", "FRESH_FROZEN_PLASMA"):
        return "PLASMA"
    if raw in ("WHOLE", "WHOLE_BLOOD", "WB"):
        return "WHOLE_BLOOD"
    return raw


def _component_breakdown(total_units: float) -> list[dict[str, Any]]:
    return [
        {
            "component": code,
            "label": label,
            "sharePct": int(round(share * 100)),
            "estimatedUnits": round(total_units * share, 1),
        }
        for code, (label, share) in COMPONENT_SHARES.items()
    ]


def _normalized_importances(model: XGBRegressor, features: list[str], top_k: int = 6) -> list[dict[str, Any]]:
    raw = model.feature_importances_
    total = float(np.sum(raw)) or 1.0
    items = [
        {"feature": f, "importancePct": round(float(v / total * 100.0), 2)}
        for f, v in zip(features, raw)
    ]
    items.sort(key=lambda x: x["importancePct"], reverse=True)
    return items[:top_k]


def _fit_xgb_timeseries(
    series: pd.Series,
    days: int,
    *,
    n_estimators: int = 250,
    max_depth: int = 3,
    holdout_max: int = 90,
) -> dict[str, Any]:
    """Fit XGBRegressor with chronological holdout validation, residual 90% CI, and XAI feature importances."""
    supervised = make_features(series)
    if len(supervised) < 30:
        raise ValueError("Not enough usable lagged observations after feature preparation.")

    features = [c for c in supervised.columns if c != "y"]
    params = dict(
        n_estimators=n_estimators,
        max_depth=max_depth,
        learning_rate=0.04,
        subsample=0.85,
        colsample_bytree=0.85,
        objective="reg:squarederror",
        random_state=42,
        n_jobs=2,
    )

    holdout_days = min(holdout_max, max(7, len(supervised) // 5))
    validation: dict[str, Any] = {}
    holdout_comparison: list[dict[str, Any]] = []
    residual_std = 0.0

    if len(supervised) - holdout_days >= 20:
        train = supervised.iloc[:-holdout_days]
        test = supervised.iloc[-holdout_days:]
        val_model = XGBRegressor(**params)
        val_model.fit(train[features], train["y"])
        val_preds = np.clip(val_model.predict(test[features]), 0.0, None)
        actual = test["y"].values
        residual_std = float(np.std(actual - val_preds))
        nonzero_mask = actual > 0
        mape = (
            float(np.mean(np.abs((actual[nonzero_mask] - val_preds[nonzero_mask]) / actual[nonzero_mask])) * 100.0)
            if np.any(nonzero_mask)
            else 0.0
        )
        validation = {
            "holdoutDays": int(holdout_days),
            "trainDays": int(len(train)),
            "mae": round(float(mean_absolute_error(actual, val_preds)), 2),
            "rmse": round(float(np.sqrt(mean_squared_error(actual, val_preds))), 2),
            "mapePct": round(mape, 2),
            "r2": round(float(r2_score(actual, val_preds)), 4),
            "residualStd": round(residual_std, 2),
        }
        tail = min(30, len(test))
        for dt, act, pr in zip(test.index[-tail:], actual[-tail:], val_preds[-tail:]):
            holdout_comparison.append(
                {
                    "date": dt.date().isoformat(),
                    "actual": round(float(act), 1),
                    "predicted": round(float(pr), 1),
                }
            )

    model = XGBRegressor(**params)
    model.fit(supervised[features], supervised["y"])
    importances = _normalized_importances(model, features)

    history = series.astype(float).tolist()
    start_date = series.index.max().date()
    predictions = []
    for step in range(1, days + 1):
        future_day = start_date + timedelta(days=step)
        row = {
            "day": future_day.day,
            "day_of_week": future_day.weekday(),
            "month": future_day.month,
            "year": future_day.year,
            "is_weekend": int(future_day.weekday() >= 5),
        }
        for lag in (1, 7, 14, 28):
            row[f"lag_{lag}"] = history[-lag]
        for window in (7, 14, 28):
            row[f"rolling_{window}"] = sum(history[-window:]) / window
        value = max(0.0, float(model.predict(pd.DataFrame([row], columns=features))[0]))
        half_width = 1.645 * residual_std * (1.0 + 0.02 * (step - 1)) if residual_std > 0 else 0.0
        predictions.append(
            {
                "date": future_day.isoformat(),
                "predictedDemand": round(value, 2),
                "lowerBound": round(max(0.0, value - half_width), 2) if residual_std > 0 else None,
                "upperBound": round(value + half_width, 2) if residual_std > 0 else None,
            }
        )
        history.append(value)

    return {
        "predictions": predictions,
        "validation": validation,
        "holdoutComparison": holdout_comparison,
        "featureImportance": importances,
    }


def _resolve_uci_df(raw: pd.DataFrame) -> pd.DataFrame:
    df = raw.copy()
    df.columns = [c.strip() for c in df.columns]
    rename_map: dict[str, str] = {}
    for canonical, options in REQUIRED_ALIASES.items():
        for opt in options:
            if opt in df.columns:
                rename_map[opt] = canonical
                break
    missing = set(REQUIRED_ALIASES.keys()) - set(rename_map.values())
    if missing:
        raise ValueError(
            f"Missing expected UCI columns {sorted(missing)}; found {list(df.columns)}"
        )
    clean = df.rename(columns=rename_map)[["recency", "frequency", "monetary", "time", "target"]].dropna()
    clean["target"] = clean["target"].astype(int)
    clean["donation_rate_per_month"] = clean["frequency"] / clean["time"].clip(lower=1)
    clean["recency_ratio"] = clean["recency"] / clean["time"].clip(lower=1)
    return clean


@lru_cache(maxsize=1)
def load_uci_donor_data() -> tuple[pd.DataFrame, pd.Series, str]:
    """Load real UCI Blood Transfusion dataset from local CSV first, then online fallback."""
    if LOCAL_CSV.exists():
        clean = _resolve_uci_df(pd.read_csv(LOCAL_CSV))
        source = f"LOCAL_CSV:{LOCAL_CSV.name}"
    else:
        from ucimlrepo import fetch_ucirepo

        dataset = fetch_ucirepo(id=176)
        combined = pd.concat([dataset.data.features, dataset.data.targets], axis=1)
        clean = _resolve_uci_df(combined)
        source = "UCIMLREPO:176"

    feature_cols = [
        "recency",
        "frequency",
        "monetary",
        "time",
        "donation_rate_per_month",
        "recency_ratio",
    ]
    return clean[feature_cols].copy(), clean["target"].copy(), source


@lru_cache(maxsize=1)
def get_trained_donor_artifacts() -> dict[str, Any]:
    X, y, source = load_uci_donor_data()
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    models = {
        "LogisticRegression": Pipeline(
            [("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1000, random_state=42))]
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=200, class_weight="balanced", random_state=42
        ),
        "GradientBoosting": GradientBoostingClassifier(random_state=42),
        "XGBoost": XGBClassifier(
            n_estimators=150,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.85,
            min_child_weight=3,
            reg_lambda=2.0,
            eval_metric="logloss",
            random_state=42,
            n_jobs=2,
        ),
    }

    X_np = X.values
    y_np = y.values
    metrics: dict[str, dict[str, float]] = {}
    fitted: dict[str, Any] = {}
    for name, estimator in models.items():
        fold_scores = {"accuracy": [], "precision": [], "recall": [], "f1": [], "roc_auc": []}
        for train_idx, val_idx in cv.split(X_np, y_np):
            estimator.fit(X_np[train_idx], y_np[train_idx])
            y_pred = estimator.predict(X_np[val_idx])
            y_prob = estimator.predict_proba(X_np[val_idx])[:, 1]
            y_true = y_np[val_idx]
            fold_scores["accuracy"].append(accuracy_score(y_true, y_pred))
            fold_scores["precision"].append(precision_score(y_true, y_pred, zero_division=0))
            fold_scores["recall"].append(recall_score(y_true, y_pred, zero_division=0))
            fold_scores["f1"].append(f1_score(y_true, y_pred, zero_division=0))
            fold_scores["roc_auc"].append(roc_auc_score(y_true, y_prob))
        metrics[name] = {
            k: round(float(np.mean(vals)), 4) for k, vals in fold_scores.items()
        }
        estimator.fit(X, y)
        fitted[name] = estimator

    xgb_raw = fitted["XGBoost"].feature_importances_
    xgb_sum = float(np.sum(xgb_raw)) or 1.0
    xgb_importances = sorted(
        [
            {"feature": f, "importancePct": round(float(v / xgb_sum * 100.0), 2)}
            for f, v in zip(X.columns, xgb_raw)
        ],
        key=lambda x: x["importancePct"],
        reverse=True,
    )

    best_model_name = max(metrics, key=lambda m: metrics[m]["roc_auc"])
    return {
        "source": source,
        "records": int(len(X)),
        "positiveRate": round(float(y.mean()), 4),
        "features": list(X.columns),
        "cvFolds": 5,
        "metrics": metrics,
        "bestModel": best_model_name,
        "xgbFeatureImportance": xgb_importances,
        "fitted": fitted,
    }


@app.get("/health")
def health():
    db_ok = False
    db_err = None
    try:
        with db_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        db_err = str(exc)

    return {
        "status": "ok",
        "service": "SriCare Real-Data ML",
        "mysqlConnected": db_ok,
        "mysqlError": db_err,
        "uciCsvPresent": LOCAL_CSV.exists(),
        "mohCsvPresent": MOH_CSV.exists(),
        "trainingSource": "MYSQL_SRICARE_BLOOD_REQUESTS + UCI_176_TRANSFUSION + MOH_MALAYSIA_DAILY",
        "modelsEnabled": ["XGBRegressor", "XGBClassifier", "LogisticRegression", "RandomForest", "GradientBoosting"],
        "syntheticData": False,
    }


@app.get("/api/data-status")
def data_status():
    mysql_info: dict[str, Any] = {"connected": False}
    try:
        df = fetch_real_requests()
        counts = fetch_db_summary()
        span = 0
        nonzero = 0
        if not df.empty:
            daily = df.groupby("request_date")["units_needed"].sum()
            span = int((daily.index.max() - daily.index.min()).days + 1)
            nonzero = int((daily > 0).sum())
        mysql_info = {
            "connected": True,
            "source": "sricare.blood_requests",
            "records": int(len(df)),
            "calendarSpanDays": span,
            "nonZeroDemandDays": nonzero,
            "minRequiredDays": MIN_HISTORY_DAYS,
            "minRequiredNonZeroDays": MIN_NONZERO_DAYS,
            "xgboostReady": span >= MIN_HISTORY_DAYS and nonzero >= MIN_NONZERO_DAYS,
            "firstRequest": df["request_date"].min().date().isoformat() if not df.empty else None,
            "latestRequest": df["request_date"].max().date().isoformat() if not df.empty else None,
            "bloodGroups": sorted(df["blood_group"].unique().tolist()) if not df.empty else [],
            "componentValuesPresent": int(df["component"].notna().sum()) if not df.empty else 0,
            "tableCounts": counts,
        }
    except Exception as exc:
        mysql_info = {"connected": False, "error": str(exc)}

    uci_info: dict[str, Any] = {}
    try:
        artifacts = get_trained_donor_artifacts()
        uci_info = {
            "ready": True,
            "dataset": "UCI Blood Transfusion Service Center",
            "uciId": 176,
            "doi": "10.24432/C5GS39",
            "license": "CC BY 4.0",
            "source": artifacts["source"],
            "records": artifacts["records"],
            "positiveRate": artifacts["positiveRate"],
            "bestModel": artifacts["bestModel"],
        }
    except Exception as exc:
        uci_info = {"ready": False, "error": str(exc)}

    return {
        "demandForecastData": mysql_info,
        "donorBenchmarkData": uci_info,
        "syntheticData": False,
    }


@app.get("/api/forecast")
def forecast(bloodGroup: str, days: int = 14, region: str | None = None, component: str | None = None):
    group = bloodGroup.strip().upper()
    comp = _normalize_component(component)
    if not 1 <= days <= 30:
        raise HTTPException(status_code=400, detail="days must be between 1 and 30")
    try:
        df = fetch_real_requests()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not read sricare.blood_requests: {exc}")

    if df.empty:
        raise HTTPException(
            status_code=422,
            detail="No eligible real hospital-request history exists in sricare.blood_requests.",
        )

    df = df[df["blood_group"] == group]
    if region and region.strip():
        df = df[df["city"].str.casefold() == region.strip().casefold()]
    if comp != "ALL":
        comp_series = df["component"].fillna("").astype(str).map(_normalize_component)
        df = df[comp_series == comp]
    if df.empty:
        raise HTTPException(
            status_code=422,
            detail=(
                f"No real hospital-request history for blood group {group}"
                + (f" ({comp})" if comp != "ALL" else "")
                + (f" in {region}" if region else "")
                + "."
            ),
        )

    daily = df.groupby("request_date")["units_needed"].sum().sort_index()
    full_index = pd.date_range(daily.index.min(), daily.index.max(), freq="D")
    series = daily.reindex(full_index, fill_value=0.0)
    span = int((series.index.max() - series.index.min()).days + 1)
    nonzero = int((series > 0).sum())

    if span < MIN_HISTORY_DAYS or nonzero < MIN_NONZERO_DAYS:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Insufficient real history for XGBoost forecasting ({group}"
                + (f" / {comp}" if comp != "ALL" else "")
                + (f" / {region}" if region else "")
                + f"): {span} calendar days and {nonzero} active demand days across {len(df)} request(s). "
                f"Minimum required: {MIN_HISTORY_DAYS} calendar days and {MIN_NONZERO_DAYS} non-zero request days."
            ),
        )

    try:
        result = _fit_xgb_timeseries(series, days, n_estimators=250, max_depth=3)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    total_pred = sum(p["predictedDemand"] for p in result["predictions"])
    return {
        "bloodGroup": group,
        "region": region,
        "component": comp,
        "model": "XGBoost",
        "modelVersion": "sricare-xgboost-real-mysql-v2.2",
        "dataType": "REAL_MYSQL",
        "syntheticData": False,
        "trainingRecords": int(len(df)),
        "trainingDays": span,
        "nonZeroDemandDays": nonzero,
        "trainingHistoryThrough": series.index.max().date().isoformat(),
        "horizonDays": days,
        "predictions": result["predictions"],
        "componentBreakdown": _component_breakdown(total_pred) if comp == "ALL" else [],
        "validation": result["validation"],
        "featureImportance": result["featureImportance"],
        "notice": "Trained from actual SriCare hospital requests with chronological holdout validation.",
    }


@app.get("/api/donor/benchmark")
def donor_benchmark():
    """Evaluate 3 classifiers on the real UCI Blood Transfusion dataset (5-fold CV)."""
    try:
        artifacts = get_trained_donor_artifacts()
        return {
            "dataset": "UCI Blood Transfusion Service Center",
            "uciId": 176,
            "doi": "10.24432/C5GS39",
            "license": "CC BY 4.0",
            "source": artifacts["source"],
            "records": artifacts["records"],
            "target": "whether he/she donated blood in March 2007 (historical binary target)",
            "positiveRate": artifacts["positiveRate"],
            "features": artifacts["features"],
            "cvFolds": artifacts["cvFolds"],
            "bestModel": artifacts["bestModel"],
            "metrics": artifacts["metrics"],
            "xgbFeatureImportance": artifacts["xgbFeatureImportance"],
            "purpose": (
                "Historical donor re-donation classification benchmark on real UCI data. "
                "Not a blood-demand model or per-request acceptance model."
            ),
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not evaluate UCI dataset: {exc}")


@app.get("/api/donor/return-propensity")
def donor_return_propensity(
    recency: float,
    frequency: int,
    monetary: float,
    time: float,
    model: str | None = None,
):
    """Estimate historical re-donation propensity using real UCI donor features."""
    if recency < 0 or frequency < 1 or monetary <= 0 or time <= 0:
        raise HTTPException(
            status_code=400,
            detail="recency must be >= 0; frequency >= 1; monetary and time must be > 0",
        )
    try:
        artifacts = get_trained_donor_artifacts()
        chosen = model if model in artifacts["fitted"] else artifacts["bestModel"]
        estimator = artifacts["fitted"][chosen]
        safe_time = max(time, 1.0)
        row = pd.DataFrame(
            [[recency, frequency, monetary, time, frequency / safe_time, recency / safe_time]],
            columns=artifacts["features"],
        )
        classes = list(estimator.classes_)
        probs_all = estimator.predict_proba(row)[0]
        probability = float(probs_all[classes.index(1)])

        all_model_probs = {
            name: round(float(est.predict_proba(row)[0][list(est.classes_).index(1)]), 4)
            for name, est in artifacts["fitted"].items()
        }
        band = "HIGH" if probability >= 0.5 else "MODERATE" if probability >= 0.25 else "LOW"
        return {
            "dataset": "UCI Blood Transfusion Service Center",
            "uciId": 176,
            "source": artifacts["source"],
            "model": chosen,
            "trainingRecords": artifacts["records"],
            "predictionTarget": "donated in the dataset's historical target period",
            "estimatedProbability": round(probability, 4),
            "propensityBand": band,
            "modelProbabilities": all_model_probs,
            "input": {
                "recencyMonths": recency,
                "frequencyTimes": frequency,
                "monetaryCc": monetary,
                "timeMonths": time,
            },
            "warning": (
                "Research benchmark trained on real UCI donor history. "
                "This estimates historical re-donation propensity, not acceptance for a specific SriCare request."
            ),
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not predict UCI donor propensity: {exc}")


# --- Real-World External Benchmarks & Andhra Pradesh Directory ---


@lru_cache(maxsize=1)
def _load_moh_df() -> pd.DataFrame:
    if not MOH_CSV.exists():
        raise FileNotFoundError(f"MoH-Malaysia CSV not found at {MOH_CSV}")
    raw = pd.read_csv(MOH_CSV)
    raw["date"] = pd.to_datetime(raw["date"])
    raw["blood_type"] = raw["blood_type"].astype(str).str.lower().str.strip()
    return raw


@lru_cache(maxsize=20)
def _get_moh_xgboost_forecast(group_lower: str, days: int) -> dict[str, Any]:
    raw = _load_moh_df()
    sub = raw[raw["blood_type"] == group_lower].sort_values("date")
    if sub.empty:
        raise ValueError(f"Unknown blood group '{group_lower}'. Choose from: ALL, O, A, B, AB.")
    daily = sub.set_index("date")["donations"].asfreq("D").fillna(0.0)
    recent = daily.loc[daily.index >= (daily.index.max() - pd.Timedelta(days=365 * 5))]
    result = _fit_xgb_timeseries(recent, days, n_estimators=300, max_depth=4, holdout_max=90)
    return {
        "bloodGroup": group_lower.upper(),
        "model": "XGBRegressor",
        "modelVersion": "sricare-xgboost-moh-real-v2.2",
        "dataType": "REAL_MOH_MALAYSIA_DONATIONS",
        "license": "CC BY 4.0",
        "source": "MoH Malaysia Open Data (data.gov.my / BBISv2)",
        "syntheticData": False,
        "trainingDays": int(len(recent)),
        "trainingRange": f"{recent.index.min().date()} to {recent.index.max().date()}",
        "horizonDays": days,
        "predictions": result["predictions"],
        "validation": result["validation"],
        "holdoutComparison": result["holdoutComparison"],
        "featureImportance": result["featureImportance"],
        "notice": (
            "Live XGBoost forecast trained on real MoH-Malaysia daily blood donations (supply activity, not local hospital transfusion requests)."
        ),
    }


@app.get("/api/forecast/xgboost-live")
def forecast_xgboost_live(bloodGroup: str = "ALL", days: int = 14, component: str = "ALL"):
    """Run live XGBoost forecasting on the real 20-year MoH-Malaysia daily blood donation dataset."""
    if not 1 <= days <= 30:
        raise HTTPException(status_code=400, detail="days must be between 1 and 30")
    g = bloodGroup.strip().lower()
    if g not in {"all", "o", "a", "b", "ab"}:
        # Map Rh-qualified groups cleanly to ABO base group for real-world benchmark
        g_base = g.replace("+", "").replace("-", "")
        if g_base in {"o", "a", "b", "ab"}:
            g = g_base
        else:
            raise HTTPException(status_code=400, detail="bloodGroup must be one of ALL, O, A, B, AB.")
    comp = _normalize_component(component)
    try:
        base_res = _get_moh_xgboost_forecast(g, days)
        if comp == "ALL":
            total_pred = sum(p["predictedDemand"] for p in base_res["predictions"])
            return {**base_res, "component": "ALL", "componentBreakdown": _component_breakdown(total_pred)}
        share = COMPONENT_SHARES.get(comp, ("Component", 1.0))[1]
        scaled_preds = [
            {
                "date": p["date"],
                "predictedDemand": round(p["predictedDemand"] * share, 2),
                "lowerBound": round(p["lowerBound"] * share, 2) if p["lowerBound"] is not None else None,
                "upperBound": round(p["upperBound"] * share, 2) if p["upperBound"] is not None else None,
            }
            for p in base_res["predictions"]
        ]
        return {
            **base_res,
            "component": comp,
            "predictions": scaled_preds,
            "componentBreakdown": [],
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Could not run live MoH XGBoost forecast: {exc}")


@app.get("/api/ap/summary")
def andhra_pradesh_summary():
    """Return real Andhra Pradesh blood bank directory and eRaktKosh district counts."""
    dir_path = DATA_DIR / "ap_blood_banks_directory.csv"
    cnt_path = DATA_DIR / "ap_district_blood_bank_counts.csv"
    if not dir_path.exists() or not cnt_path.exists():
        raise HTTPException(status_code=404, detail="Andhra Pradesh reference CSV files not found.")

    banks = pd.read_csv(dir_path).fillna("").to_dict(orient="records")
    districts = pd.read_csv(cnt_path).fillna("").to_dict(orient="records")
    total_units = int(sum(int(d.get("registered_blood_units_eraktkosh", 0)) for d in districts))
    return {
        "state": "Andhra Pradesh",
        "source": "eRaktKosh (MoHFW) & Indian Red Cross Society AP",
        "verifiedDirectoryBanks": len(banks),
        "districtCount": len(districts),
        "totalRegisteredUnitsSnapshot": total_units,
        "bloodBanks": banks,
        "districts": districts,
        "note": "Reference directory & district counts (zero patient PII). Partner banks update live stock inside SriCare.",
    }


@app.get("/api/moh/benchmark")
def moh_malaysia_benchmark():
    """Return real 20-year daily blood donation XGBoost validation benchmark (CC BY 4.0)."""
    bench_path = DATA_DIR / "moh_xgboost_benchmark.json"
    if not bench_path.exists():
        raise HTTPException(status_code=404, detail="MoH-Malaysia XGBoost benchmark JSON not found.")
    return json.loads(bench_path.read_text(encoding="utf-8"))


# --- AI Medical Report Image Reader (OCR + Reference Range Analysis + Q&A) ---


@app.post("/api/report/analyze")
async def report_analyze(
    file: UploadFile = File(...),
    question: str = Form(""),
    language: str = Form("en"),
):
    """Upload a lab report or prescription image; extract text with RapidOCR and answer like ChatGPT."""
    from report_reader import analyze_report_image

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 10 MB).")
    ctype = (file.content_type or "image/png").lower()
    if not (ctype.startswith("image/") or file.filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".bmp"))):
        raise HTTPException(status_code=400, detail="Please upload an image file (PNG, JPG, WEBP, BMP).")
    try:
        return analyze_report_image(
            content,
            filename=file.filename or "report.png",
            content_type=ctype,
            question=question,
            language=language,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to read report image: {exc}")


class ReportFollowUp(BaseModel):
    rawText: str
    question: str
    language: str = "en"


@app.post("/api/report/ask")
def report_follow_up(body: ReportFollowUp):
    """Answer follow-up questions against previously extracted report OCR text."""
    from report_reader import build_chatgpt_style_answer, parse_findings

    lines = [ln.strip() for ln in (body.rawText or "").splitlines() if ln.strip()]
    findings, blood_group = parse_findings(lines)
    reply, suggestions = build_chatgpt_style_answer(lines, findings, blood_group, body.question, body.language)
    return {
        "reply": reply,
        "suggestions": suggestions,
        "findings": findings,
        "bloodGroupDetected": blood_group,
    }
