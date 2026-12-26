# SriCare Hybrid Real-Data ML Service

This service combines:
1. **Real MySQL Demand Forecasting (`XGBRegressor`)**: Reads genuine hospital request rows from `sricare.blood_requests`. Trains XGBoost with chronological holdout validation, 90% residual prediction intervals, and XAI feature importances when the series meets `ML_MIN_HISTORY_DAYS` (default `90`) and `ML_MIN_NONZERO_DAYS` (default `30`). Otherwise returns HTTP 422 so Spring Boot clearly labels its seasonal baseline estimate without fabricating demand rows.
2. **Real 20-Year MoH-Malaysia Live XGBoost Forecast (`XGBRegressor`)**: Loads `ml_service/data/moh_blood_donations_by_group.csv` (38,305 daily rows, CC BY 4.0) to serve live 7/14/30-day forecasts, 90-day holdout actual-vs-predicted comparisons, and XAI feature importances (`R² = 0.77–0.89`).
3. **Real UCI Donor Return Predictions (`XGBClassifier` + 3 baselines)**: Loads `ml_service/data/transfusion.csv` (UCI ID 176, DOI `10.24432/C5GS39`, CC BY 4.0, 748 real records) with optional online `ucimlrepo` fallback. Serves 5-fold stratified CV benchmarks (`LogisticRegression`, `RandomForest`, `GradientBoosting`, `XGBoost`), XGBoost feature importances, and live donor re-donation propensity predictions.

## Run

```powershell
$env:SRICARE_DB_HOST='127.0.0.1'
$env:SRICARE_DB_PORT='3306'
$env:SRICARE_DB_NAME='sricare'
$env:SRICARE_DB_USER='your_mysql_username'
$env:SRICARE_DB_PASSWORD='your_mysql_password'
uvicorn app:app --host 127.0.0.1 --port 8001
```

## Endpoints
- `GET /health`
- `GET /api/data-status`
- `GET /api/forecast?bloodGroup=O%2B&days=14&region=Hyderabad`
- `GET /api/forecast/xgboost-live?bloodGroup=ALL&days=14`
- `GET /api/moh/benchmark`
- `GET /api/donor/benchmark`
- `GET /api/donor/return-propensity?recency=2&frequency=5&monetary=1250&time=30&model=XGBoost`
- `GET /api/ap/summary`
- `POST /api/report/analyze` & `POST /api/report/ask`
