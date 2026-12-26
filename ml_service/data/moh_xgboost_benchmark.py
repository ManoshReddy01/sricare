"""Real-World Daily Blood-Bank Time-Series XGBoost Benchmark (MoH Malaysia, CC BY 4.0).

Source:
  - Official Ministry of Health Malaysia Open Data (`data.gov.my` / `MoH-Malaysia/data-darah-public`)
  - File: `ml_service/data/moh_blood_donations_by_group.csv` (38,305 daily rows, 2006-01-01 to 2026-12-22)
  - License: Creative Commons Attribution 4.0 (CC BY 4.0)

Important provenance note:
  This dataset records REAL daily blood DONATIONS (supply / blood-bank activity) by ABO group
  (A, B, O, AB, all) — NOT hospital transfusion requests with Rh (+/-). It is used strictly as
  an external real-world daily time-series validation benchmark for SriCare's XGBoost pipeline.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from xgboost import XGBRegressor

DATA_PATH = Path(__file__).resolve().parent / "moh_blood_donations_by_group.csv"
OUT_PATH = Path(__file__).resolve().parent / "moh_xgboost_benchmark.json"


def make_features(series: pd.Series) -> pd.DataFrame:
    df = pd.DataFrame({"y": series.astype(float)})
    idx = pd.DatetimeIndex(df.index)
    df["day"] = idx.day
    df["day_of_week"] = idx.dayofweek
    df["month"] = idx.month
    df["year"] = idx.year
    df["is_weekend"] = (idx.dayofweek >= 5).astype(int)
    for lag in (1, 7, 14, 28):
        df[f"lag_{lag}"] = df["y"].shift(lag)
    for window in (7, 14, 28):
        df[f"rolling_{window}"] = df["y"].shift(1).rolling(window).mean()
    return df.dropna()


def run_benchmark(holdout_days: int = 90) -> dict:
    raw = pd.read_csv(DATA_PATH)
    raw["date"] = pd.to_datetime(raw["date"])
    results = {}

    for group in ["all", "o", "a", "b", "ab"]:
        sub = raw[raw["blood_type"] == group].sort_values("date")
        daily = sub.set_index("date")["donations"].asfreq("D").fillna(0.0)
        # Use recent 5 years for fast, seasonally relevant training (still >1,700 daily observations!)
        recent = daily.loc[daily.index >= (daily.index.max() - pd.Timedelta(days=365 * 5))]
        sup = make_features(recent)
        features = [c for c in sup.columns if c != "y"]

        train = sup.iloc[:-holdout_days]
        test = sup.iloc[-holdout_days:]

        model = XGBRegressor(
            n_estimators=300,
            max_depth=4,
            learning_rate=0.04,
            subsample=0.85,
            colsample_bytree=0.85,
            objective="reg:squarederror",
            random_state=42,
            n_jobs=2,
        )
        model.fit(train[features], train["y"])
        preds = np.clip(model.predict(test[features]), 0.0, None)
        actual = test["y"].values

        mae = float(mean_absolute_error(actual, preds))
        rmse = float(np.sqrt(mean_squared_error(actual, preds)))
        r2 = float(r2_score(actual, preds))
        nonzero_mask = actual > 0
        mape = float(np.mean(np.abs((actual[nonzero_mask] - preds[nonzero_mask]) / actual[nonzero_mask])) * 100.0)
        raw_imp = model.feature_importances_
        imp_sum = float(raw_imp.sum()) or 1.0
        top_features = sorted(
            [
                {"feature": feat, "importancePct": round(float(val / imp_sum * 100.0), 2)}
                for feat, val in zip(features, raw_imp)
            ],
            key=lambda x: x["importancePct"],
            reverse=True,
        )[:5]

        results[group.upper()] = {
            "trainDays": int(len(train)),
            "holdoutDays": int(len(test)),
            "trainRange": f"{train.index.min().date()} to {train.index.max().date()}",
            "holdoutRange": f"{test.index.min().date()} to {test.index.max().date()}",
            "avgActualDaily": round(float(actual.mean()), 2),
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "mapePct": round(mape, 2),
            "r2": round(r2, 4),
            "topFeatures": top_features,
        }

    summary = {
        "dataset": "Ministry of Health Malaysia — Daily Blood Donations by Blood Group (data.gov.my / BBISv2)",
        "sourceUrl": "https://storage.data.gov.my/healthcare/blood_donations.csv",
        "license": "CC BY 4.0",
        "totalRows": int(len(raw)),
        "fullDateRange": f"{raw['date'].min().date()} to {raw['date'].max().date()}",
        "targetType": "DAILY_BLOOD_DONATIONS_SUPPLY (not hospital transfusion requests)",
        "model": "XGBRegressor (chronological holdout, zero leakage)",
        "holdoutDays": holdout_days,
        "metricsByBloodGroup": results,
    }
    OUT_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    run_benchmark()
