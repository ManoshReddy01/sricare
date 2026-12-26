# SriCare: Unified Blood Donation, Health Records & ML Platform

Everything runs as **one project** with just **two commands** (backend + frontend). No separate Python server is required to run OptiMatch, XAI explanations, Demand Forecasting, Adaptive Inventory Policy, FedBlood DP summaries, Multilingual AI Chatbot, or Sliding Donation Camps.

---

## 1. One-Time MySQL Setup (MySQL 8.0+)

In MySQL Workbench or `mysql -u root -p` (create database first if needed):

```sql
CREATE DATABASE IF NOT EXISTS sricare;
USE sricare;
SOURCE database/01_sample_data.sql;
SOURCE database/02_schema_additions.sql;
SOURCE database/03_new_features.sql;
```

Default Admin login: `admin@sricare.in` / `sricareadmin`

---

## 2. Run Everything (3 Terminals — Backend + Frontend + Real-Data ML)

**Terminal 1 — Backend (port `1027`):**
```powershell
cd backend
.\mvnw.cmd clean spring-boot:run
```

**Terminal 2 — Real-Data Python ML Service (port `8001`):**
```powershell
cd ml_service/sricare_xgboost
$env:SRICARE_DB_HOST='127.0.0.1'
$env:SRICARE_DB_PORT='3306'
$env:SRICARE_DB_NAME='sricare'
$env:SRICARE_DB_USER='your_mysql_username'
$env:SRICARE_DB_PASSWORD='your_mysql_password'
uvicorn app:app --host 127.0.0.1 --port 8001
```

**Terminal 3 — Frontend (port `5173`):**
```powershell
cd sricare-frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

> **New Features Added:**
> - **AI Medical Report Reader (`/ai-report-chat` & 📷 button in Voice Assistant):** Upload any lab report photo (CBC, Blood Group, Glucose, HbA1c, Kidney, Liver, Lipid, Thyroid) for local **RapidOCR** reading, HIGH/LOW/NORMAL flagging, and ChatGPT-style Q&A in English, Hindi, or Telugu (optional Vision LLM via `SRICARE_AI_API_KEY`).
> - **Andhra Pradesh Real Blood-Bank Network (`database/06_andhra_pradesh_blood_banks.sql`):** 13 verified Government, Red Cross & Charitable blood banks across Vijayawada, Machilipatnam, Gudivada, Guntur, Visakhapatnam, Tirupati, Kakinada & Rajahmundry (plus GPS coordinates for existing AP banks — 22 total) and eRaktKosh 28-district counts.
> - **Real Road-Network Routing (`RouteMap.tsx`):** OSRM driving polyline, ETA, detour factor, turn-by-turn steps & Google Maps navigation handoff after donor acceptance.
> - **Real-World 20-Year Live XGBoost Forecasting (`ml_service/data/moh_blood_donations_by_group.csv`):** Official MoH-Malaysia open dataset (`38,305` rows, CC BY 4.0) powering live 7/14/30-day `XGBRegressor` forecasts (`/api/ml/forecast/xgboost-live`), 90% residual prediction intervals, actual-vs-predicted holdout overlay, and XAI feature importance (`R² = 0.77–0.89`).

> **Hybrid Data Policy:**
> - **Donor Return Predictions** (`/api/ml/donor/benchmark`, `/api/ml/donor/return-propensity`) train live on the real **UCI Blood Transfusion Service Center dataset** (`ml_service/data/transfusion.csv`, 748 records, DOI `10.24432/C5GS39`, CC BY 4.0) comparing Logistic Regression, Random Forest, Gradient Boosting, and **XGBoost Classifier** (5-fold CV: `0.7834` accuracy, `0.4414` F1, `0.7432` ROC-AUC) with XAI feature importance.
> - **200 UCI-derived Donor Profiles** (`database/04_kaggle_donors.sql`) can be loaded into `sricare.donors` for richer matching and evaluation.
> - **Demand Forecasting** (`/api/ml/forecast/demand`) trains **XGBoost** (`XGBRegressor`) on real `sricare.blood_requests` rows when history reaches 90 calendar days & 30 active days (with holdout metrics, 90% residual intervals & XAI feature importance); until then, it clearly labels its seasonal stock-coverage **Baseline Estimate** without fabricating hospital request data.

---

## 3. Integrated Features

- **5 User Roles:** Patient, Donor, Blood Bank, Hospital, Admin (BCrypt + JWT auth, Forgot Password, Google demo sign-in).
- **Sliding Donation Camp Notifications:** Live auto-scrolling banner on both the **Landing Page** and **every Dashboard** with detail modal, Share, Google Maps link, Forward to Admin, and **+ Post camp** submission for Admin approval.
- **Multilingual UI + AI Voice Chatbot (English / Hindi / Telugu):** Language selector in the landing page navbar and every dashboard header, synced with `VoiceAssistant` (voice input, spoken replies, GPS toggle for nearest blood banks, offline Hindi/Telugu/English rule-based fallback, optional OpenAI key in `application.properties`).
- **OptiMatch + XAI (`/api/ml/match/optimized`):** 6-criteria blood-group-aware matching (`distance`, `compatibility`, `rank`, `availability`, `rarity`, `response likelihood`) with urgency modes and expandable **"Why?"** contribution bars on `RequestBlood` — plus side-by-side **Distance Only (Baseline)** toggle.
- **Demand Forecasting & Adaptive Policy (`/api/ml/forecast/demand`, `/api/ml/inventory/policy/{bankId}`):** 7/14/30-day seasonal demand forecast with 90% prediction intervals and smart restock/mobilization recommendations on `BloodBankDashboard`.
- **FedBlood Privacy-Preserving Aggregates (`/api/ml/federated/summary`):** Cross-bank/hospital aggregate counts protected with Laplace Differential Privacy (`ε` slider) and live `OptiMatch` vs Baseline evaluation tab on `AdminDashboard`.
- **Patient Health Records & Donor Gamification:** Hospital search + prescriptions/reports/bills with images; Bronze/Silver/Gold donor ranks.

---

## 4. Optional: Kaggle Dataset Benchmark (for IEEE Paper)

1. Download the **Blood Transfusion Service Center** CSV from Kaggle/UCI and save it as:
   `ml_service/data/transfusion.csv`
2. Run 5-fold cross-validated benchmark (Logistic Regression, Random Forest, Gradient Boosting):
   ```powershell
   python ml_service/data/kaggle_loader.py --csv ml_service/data/transfusion.csv
   ```
3. *(Optional)* Load 200 anonymized donor rows into MySQL for larger-scale OptiMatch testing:
   ```powershell
   python ml_service/data/seed_from_kaggle.py --csv ml_service/data/transfusion.csv --out database/04_kaggle_donors.sql
   ```
