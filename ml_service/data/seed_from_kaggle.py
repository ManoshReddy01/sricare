"""
Generate SQL INSERT statements for SriCare's `donors` table from Kaggle's
Blood Transfusion Service Center CSV (`transfusion.csv`) so you can load
748 real RFMT donor profiles with Hyderabad coordinates & realistic blood groups.

Usage:
  python ml_service/data/seed_from_kaggle.py --csv ml_service/data/transfusion.csv --out database/04_kaggle_donors.sql
"""
from __future__ import annotations

import argparse
from datetime import date, timedelta
from pathlib import Path
import random

from kaggle_loader import load_transfusion_dataset

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]
BLOOD_WEIGHTS = [0.34, 0.04, 0.21, 0.025, 0.28, 0.03, 0.06, 0.015]


def generate_sql(csv_path: str, out_sql: str, limit: int = 200, seed: int = 42) -> None:
    rng = random.Random(seed)
    df = load_transfusion_dataset(csv_path).head(limit)
    today = date.today()

    lines = [
        "-- Generated from Kaggle/UCI Blood Transfusion Service Center dataset",
        "-- Optional: load into sricare database for larger-scale OptiMatch/FedBlood testing",
        "USE sricare;",
        "",
    ]

    for idx, row in df.iterrows():
        bg = rng.choices(BLOOD_GROUPS, weights=BLOOD_WEIGHTS, k=1)[0]
        recency_months = max(1, int(row["recency"]))
        freq = max(1, int(row["frequency"]))
        last_date = today - timedelta(days=recency_months * 30)
        lat = round(17.36 + rng.random() * 0.16, 6)
        lng = round(78.36 + rng.random() * 0.18, 6)
        gender = rng.choice(["Male", "Female"])
        weight = rng.randint(52, 85)
        available = "TRUE" if int(row["target"]) == 1 or rng.random() > 0.25 else "FALSE"
        chronic = "FALSE"
        name = f"Kaggle Donor {idx + 1}"
        email = f"kdonor{idx + 1}@sricare.demo"
        phone = f"+9198000{idx + 1:05d}"

        lines.append(
            "INSERT INTO donors (full_name, gender, date_of_birth, blood_group, weight_kg, "
            "phone, email, city, pincode, latitude, longitude, last_donation_date, "
            "is_available, has_chronic_condition, donation_count) VALUES "
            f"('{name}', '{gender}', '1994-05-15', '{bg}', {weight}, '{phone}', '{email}', "
            f"'Hyderabad', '500032', {lat}, {lng}, '{last_date.isoformat()}', "
            f"{available}, {chronic}, {freq});"
        )

    out_path = Path(out_sql)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {len(df)} donor INSERT rows to {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", default="ml_service/data/transfusion.csv")
    parser.add_argument("--out", default="database/04_kaggle_donors.sql")
    parser.add_argument("--limit", type=int, default=200)
    args = parser.parse_args()
    generate_sql(args.csv, args.out, args.limit)
