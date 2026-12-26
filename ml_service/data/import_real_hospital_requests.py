"""Validated CSV importer for REAL anonymized hospital / blood-bank request logs.

Inserts genuine historical blood request rows into `sricare.blood_requests`
tagged with `request_type='REAL_HOSPITAL_IMPORT'`, without accepting or storing
patient names, phone numbers, addresses, or other PII.

Usage (preview first — recommended):
  python ml_service/data/import_real_hospital_requests.py --csv path/to/real_data.csv --dry-run

Usage (write to MySQL after verifying dry-run output):
  $env:SRICARE_DB_HOST='127.0.0.1'
  $env:SRICARE_DB_PORT='3306'
  $env:SRICARE_DB_NAME='sricare'
  $env:SRICARE_DB_USER='root'
  $env:SRICARE_DB_PASSWORD='root'
  python ml_service/data/import_real_hospital_requests.py --csv path/to/real_data.csv --commit
"""
from __future__ import annotations

import argparse
import os
import sys
import uuid
from pathlib import Path

import pandas as pd
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

VALID_GROUPS = {"O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"}
PII_COLUMNS = {
    "patient_name", "name", "full_name", "phone", "mobile", "contact",
    "email", "address", "aadhaar", "aadhar", "mrn", "uhid", "dob",
}

COLUMN_ALIASES = {
    "request_date": ["request_date", "date", "req_date", "issue_date", "transfusion_date"],
    "blood_group": ["blood_group", "bloodgroup", "group", "bg", "abo_rh"],
    "component": ["component", "product", "blood_component", "item"],
    "units_needed": ["units_needed", "units", "qty", "quantity", "units_issued", "units_requested"],
    "city": ["city", "location", "region", "district"],
    "urgency": ["urgency", "priority", "request_priority"],
    "status": ["status", "outcome", "request_status"],
    "hospital_code": ["hospital_code", "hospital_id", "hospital_name", "bank_code", "source_id", "requester_name"],
    "latitude": ["latitude", "lat"],
    "longitude": ["longitude", "lng", "lon"],
}


def build_engine():
    host = os.getenv("SRICARE_DB_HOST", "127.0.0.1")
    port = int(os.getenv("SRICARE_DB_PORT", "3306"))
    name = os.getenv("SRICARE_DB_NAME", "sricare")
    user = os.getenv("SRICARE_DB_USER")
    password = os.getenv("SRICARE_DB_PASSWORD")
    if not user or password is None:
        raise RuntimeError("Set SRICARE_DB_USER and SRICARE_DB_PASSWORD before using --commit.")
    url = URL.create("mysql+pymysql", username=user, password=password, host=host, port=port, database=name)
    return create_engine(url, pool_pre_ping=True)


def normalize_dataframe(csv_path: Path) -> tuple[pd.DataFrame, list[str], list[str]]:
    raw = pd.read_csv(csv_path)
    raw.columns = [c.strip().lower().replace(" ", "_") for c in raw.columns]

    flagged_pii = sorted([c for c in raw.columns if c in PII_COLUMNS])
    if flagged_pii:
        # Never store PII — drop immediately and warn
        raw = raw.drop(columns=flagged_pii)

    rename_map = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for a in aliases:
            if a in raw.columns and canonical not in rename_map.values():
                rename_map[a] = canonical
                break

    df = raw.rename(columns=rename_map).copy()
    required = ["request_date", "blood_group", "units_needed", "city"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(
            f"Missing required column(s): {missing}. Found columns: {list(raw.columns)}"
        )

    errors: list[str] = []
    clean_rows = []
    for i, row in df.iterrows():
        line_no = i + 2
        dt = pd.to_datetime(row.get("request_date"), errors="coerce")
        if pd.isna(dt):
            errors.append(f"Row {line_no}: invalid request_date '{row.get('request_date')}'")
            continue

        bg = str(row.get("blood_group", "")).strip().upper().replace(" ", "")
        if bg not in VALID_GROUPS:
            errors.append(f"Row {line_no}: invalid blood_group '{row.get('blood_group')}'")
            continue

        units = pd.to_numeric(row.get("units_needed"), errors="coerce")
        if pd.isna(units) or units <= 0 or units > 500:
            errors.append(f"Row {line_no}: invalid units_needed '{row.get('units_needed')}'")
            continue

        city = str(row.get("city", "")).strip()
        if not city or city.lower() == "nan":
            errors.append(f"Row {line_no}: missing city")
            continue

        component = row.get("component")
        component_val = None if pd.isna(component) or not str(component).strip() else str(component).strip()

        urgency = row.get("urgency")
        urgency_val = "Urgent" if pd.isna(urgency) or not str(urgency).strip() else str(urgency).strip().title()

        status = row.get("status")
        status_val = "Fulfilled" if pd.isna(status) or not str(status).strip() else str(status).strip().title()

        hosp = row.get("hospital_code")
        hosp_val = "ANONYMIZED_HOSPITAL" if pd.isna(hosp) or not str(hosp).strip() else str(hosp).strip()

        lat = pd.to_numeric(row.get("latitude"), errors="coerce") if "latitude" in df.columns else None
        lng = pd.to_numeric(row.get("longitude"), errors="coerce") if "longitude" in df.columns else None

        clean_rows.append(
            {
                "request_date": dt.to_pydatetime(),
                "blood_group": bg,
                "component": component_val,
                "units_needed": int(round(float(units))),
                "city": city,
                "urgency": urgency_val,
                "status": status_val,
                "hospital_name": hosp_val,
                "requester_name": hosp_val,
                "latitude": None if lat is None or pd.isna(lat) else float(lat),
                "longitude": None if lng is None or pd.isna(lng) else float(lng),
            }
        )

    return pd.DataFrame(clean_rows), errors, flagged_pii


def print_readiness(df: pd.DataFrame, min_days: int = 90, min_nonzero: int = 30) -> None:
    print(f"\nValid rows parsed: {len(df)}")
    if df.empty:
        return
    dates = pd.to_datetime(df["request_date"]).dt.normalize()
    span = int((dates.max() - dates.min()).days + 1)
    active = int(dates.nunique())
    print(f"Date range: {dates.min().date()} -> {dates.max().date()} ({span} calendar days, {active} active days)")
    print(f"Cities: {sorted(df['city'].unique().tolist())}")
    print("\nXGBoost readiness by blood group (threshold: >=90 calendar days, >=30 active days):")
    for bg, grp in df.groupby("blood_group"):
        g_dates = pd.to_datetime(grp["request_date"]).dt.normalize()
        g_span = int((g_dates.max() - g_dates.min()).days + 1)
        g_active = int(g_dates.nunique())
        ready = "READY" if (g_span >= min_days and g_active >= min_nonzero) else "NEED MORE DATA"
        print(f"  {bg:<4} rows={len(grp):<5} span={g_span:<4}d active={g_active:<4}d  [{ready}]")


def insert_into_mysql(df: pd.DataFrame) -> tuple[int, int]:
    engine = build_engine()
    inserted = 0
    skipped = 0
    check_sql = text("""
        SELECT COUNT(*) FROM blood_requests
        WHERE request_date = :request_date
          AND blood_group = :blood_group
          AND units_needed = :units_needed
          AND city = :city
          AND hospital_name = :hospital_name
          AND COALESCE(component, '') = COALESCE(:component, '')
    """)
    insert_sql = text("""
        INSERT INTO blood_requests (
            id, requester_name, hospital_name, blood_group, component,
            units_needed, city, latitude, longitude, urgency, status,
            request_date, created_at, updated_at, request_type
        ) VALUES (
            :id, :requester_name, :hospital_name, :blood_group, :component,
            :units_needed, :city, :latitude, :longitude, :urgency, :status,
            :request_date, NOW(), NOW(), 'REAL_HOSPITAL_IMPORT'
        )
    """)
    with engine.begin() as conn:
        for rec in df.to_dict(orient="records"):
            exists = int(conn.execute(check_sql, rec).scalar() or 0)
            if exists > 0:
                skipped += 1
                continue
            payload = dict(rec)
            payload["id"] = str(uuid.uuid4())
            conn.execute(insert_sql, payload)
            inserted += 1
    return inserted, skipped


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate and import anonymized real hospital blood request CSV into MySQL.")
    parser.add_argument("--csv", required=True, help="Path to anonymized hospital/blood-bank CSV file")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--dry-run", action="store_true", help="Validate and preview only (no database writes)")
    group.add_argument("--commit", action="store_true", help="Insert validated rows into sricare.blood_requests")
    args = parser.parse_args()

    csv_path = Path(args.csv)
    if not csv_path.exists():
        print(f"ERROR: File not found: {csv_path}", file=sys.stderr)
        return 1

    clean_df, errors, flagged_pii = normalize_dataframe(csv_path)
    if flagged_pii:
        print(f"WARNING: Dropped PII column(s) automatically (never imported): {flagged_pii}")
    if errors:
        print(f"Skipped {len(errors)} invalid row(s):")
        for e in errors[:15]:
            print("  -", e)
        if len(errors) > 15:
            print(f"  ... and {len(errors) - 15} more")

    print_readiness(clean_df)

    if args.dry_run:
        print("\nDRY RUN complete — no rows written to MySQL.")
        return 0

    if clean_df.empty:
        print("No valid rows to import.", file=sys.stderr)
        return 1

    inserted, skipped = insert_into_mysql(clean_df)
    print(f"\nCOMMIT complete: inserted={inserted}, duplicates_skipped={skipped} (tagged request_type='REAL_HOSPITAL_IMPORT').")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
