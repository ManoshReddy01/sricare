# Collecting Real Hospital / Blood Bank Data for SriCare (IEEE-Ready Guide)

To activate **live XGBoost demand forecasting** in SriCare without synthetic data, gather **anonymized historical blood request/issue logs** covering at least:
- **90+ calendar days** (ideally 6–12 months for strong IEEE time-series evaluation), and
- **30+ active demand days** per blood group & city.

## 1. Columns to Request (NO Patient PII!)
Give the hospital or blood bank **`ml_service/data/hospital_requests_template.csv`**.

| Column | Required? | Example | Notes |
| :--- | :---: | :--- | :--- |
| `request_date` | Yes | `2026-09-01` | Date of blood request or issue (`YYYY-MM-DD`) |
| `blood_group` | Yes | `O+` | One of `O+`, `O-`, `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-` |
| `units_needed` | Yes | `4` | Positive integer count of units requested/issued |
| `city` | Yes | `Hyderabad` | City or district name (consistent spelling) |
| `component` | Optional | `PRBC` | `Whole Blood`, `PRBC`, `Platelets`, `FFP`, etc. |
| `urgency` | Optional | `Urgent` | `Emergency`, `Urgent`, `Normal` |
| `status` | Optional | `Fulfilled` | `Fulfilled`, `Pending`, `Cancelled`, `Rejected` |
| `hospital_code` | Optional | `HOSP-01` | Anonymized partner code (do NOT use patient name) |
| `latitude` / `longitude` | Optional | `17.4399` / `78.4983` | Hospital/blood-bank coordinates only |

**DO NOT collect:** patient names, phone numbers, email, Aadhaar/ID numbers, home addresses, DOB, or MRN/UHID. The importer automatically detects and drops common PII columns if accidentally present.

## 2. Where to Gather Real Data
- Partner **college/teaching hospitals** or **local blood banks** (ask for anonymized daily issue register exports — Excel/CSV).
- **Red Cross / Rotary / Charitable blood centres** with written permission for academic research.
- Record **written approval/permission** (date, institution type, date range, anonymization confirmation) for your IEEE paper's Ethics & Data Availability statement.

## 3. Validate First (Dry Run)
```powershell
python ml_service/data/import_real_hospital_requests.py --csv path\to\your_real_data.csv --dry-run
```
This checks dates, blood groups, units, drops any PII columns, and prints **XGBoost readiness per blood group** without touching MySQL.

## 4. Import into MySQL (Safe & Deduplicated)
```powershell
$env:SRICARE_DB_HOST='127.0.0.1'
$env:SRICARE_DB_PORT='3306'
$env:SRICARE_DB_NAME='sricare'
$env:SRICARE_DB_USER='root'
$env:SRICARE_DB_PASSWORD='root'
python ml_service/data/import_real_hospital_requests.py --csv path\to\your_real_data.csv --commit
```
- All imported rows are tagged `request_type = 'REAL_HOSPITAL_IMPORT'`.
- Re-running the same file skips duplicates automatically.
- Once enough days are imported, refresh `http://localhost:5173/demand-prediction` — SriCare automatically switches from **Baseline Mode** to **Live XGBoost (Real MySQL Data)**!
