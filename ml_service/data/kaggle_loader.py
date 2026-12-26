"""
Kaggle / UCI Blood Transfusion Service Center dataset loader & benchmark script.

Dataset:
  - Name: Blood Transfusion Service Center (UCI ML Repository / Kaggle)
  - Typical Kaggle slug: "blood-transfusion-service-center"
    (or download directly as ml_service/data/transfusion.csv)
  - Columns (5):
      1. Recency (months)
      2. Frequency (times)
      3. Monetary (c.c. blood)
      4. Time (months)
      5. whether he/she donated blood in March 2007  (binary target: 0/1)

Usage:
  python ml_service/data/kaggle_loader.py --csv ml_service/data/transfusion.csv
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd


REQUIRED_ALIASES = {
    "recency": ["Recency (months)", "recency", "Recency"],
    "frequency": ["Frequency (times)", "frequency", "Frequency"],
    "monetary": ["Monetary (c.c. blood)", "monetary", "Monetary"],
    "time": ["Time (months)", "time", "Time"],
    "target": [
        "whether he/she donated blood in March 2007",
        "donated",
        "Class",
        "target",
    ],
}


def resolve_columns(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [c.strip() for c in df.columns]
    rename_map = {}
    for canonical, options in REQUIRED_ALIASES.items():
        for opt in options:
            if opt in df.columns:
                rename_map[opt] = canonical
                break
    missing = set(REQUIRED_ALIASES.keys()) - set(rename_map.values())
    if missing:
        raise ValueError(
            f"Missing expected columns for {sorted(missing)}. Found columns: {list(df.columns)}"
        )
    return df.rename(columns=rename_map)[["recency", "frequency", "monetary", "time", "target"]]


def load_transfusion_dataset(csv_path: str | Path) -> pd.DataFrame:
    path = Path(csv_path)
    if not path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {path}.\n"
            "Download the Blood Transfusion Service Center CSV from Kaggle/UCI and save it as:\n"
            f"  {path.resolve()}"
        )
    df = pd.read_csv(path)
    clean = resolve_columns(df).dropna()
    clean["target"] = clean["target"].astype(int)
    # Engineered SriCare features used in OptiMatch response likelihood
    clean["donation_rate_per_month"] = clean["frequency"] / (clean["time"].clip(lower=1))
    clean["recency_ratio"] = clean["recency"] / (clean["time"].clip(lower=1))
    clean["monetary_per_donation"] = clean["monetary"] / (clean["frequency"].clip(lower=1))
    return clean


def run_benchmark(csv_path: str, out_json: str | None = None) -> dict:
    from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
    from sklearn.model_selection import StratifiedKFold
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler
    from xgboost import XGBClassifier

    df = load_transfusion_dataset(csv_path)
    feature_cols = [
        "recency",
        "frequency",
        "monetary",
        "time",
        "donation_rate_per_month",
        "recency_ratio",
    ]
    X = df[feature_cols].values
    y = df["target"].values

    models = {
        "LogisticRegression": Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1000, random_state=42))]),
        "RandomForest": RandomForestClassifier(n_estimators=200, random_state=42, class_weight="balanced"),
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

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results = {}
    for name, model in models.items():
        fold_scores = {"accuracy": [], "precision": [], "recall": [], "f1": [], "roc_auc": []}
        for train_idx, val_idx in cv.split(X, y):
            model.fit(X[train_idx], y[train_idx])
            y_pred = model.predict(X[val_idx])
            y_prob = model.predict_proba(X[val_idx])[:, 1]
            y_true = y[val_idx]
            fold_scores["accuracy"].append(accuracy_score(y_true, y_pred))
            fold_scores["precision"].append(precision_score(y_true, y_pred, zero_division=0))
            fold_scores["recall"].append(recall_score(y_true, y_pred, zero_division=0))
            fold_scores["f1"].append(f1_score(y_true, y_pred, zero_division=0))
            fold_scores["roc_auc"].append(roc_auc_score(y_true, y_prob))
        results[name] = {
            metric: round(float(np.mean(vals)), 4)
            for metric, vals in fold_scores.items()
        }

    summary = {
        "dataset": "Blood Transfusion Service Center (UCI / Kaggle, transfusion.csv)",
        "num_rows": int(len(df)),
        "positive_rate": round(float(y.mean()), 4),
        "features": feature_cols,
        "cv_folds": 5,
        "best_model": max(results, key=lambda m: results[m]["roc_auc"]),
        "metrics": results,
    }

    print(json.dumps(summary, indent=2))
    if out_json:
        Path(out_json).parent.mkdir(parents=True, exist_ok=True)
        Path(out_json).write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(f"\nSaved benchmark results to {out_json}")
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark donor return/response prediction on Kaggle transfusion.csv")
    parser.add_argument("--csv", default="ml_service/data/transfusion.csv", help="Path to Kaggle transfusion.csv")
    parser.add_argument("--out", default="ml_service/data/kaggle_benchmark_results.json", help="Output JSON path")
    args = parser.parse_args()
    try:
        run_benchmark(args.csv, args.out)
        return 0
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
