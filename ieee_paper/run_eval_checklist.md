# IEEE Paper Experiment Checklist (All Core Tables Filled With Measured Values)

All three quantitative tables in `ieee_paper/sricare_ieee_paper.tex` now contain **real measured values** from the live 230-donor MySQL database and the real UCI dataset (`transfusion.csv`, `n = 748`).

To reproduce or refresh after adding more real hospital requests:

1. **Table I — OptiMatch Ablation Study**
   ```powershell
   Invoke-RestMethod "http://localhost:1027/api/ml/evaluation/ablation?latitude=17.4399&longitude=78.4983"
   ```
2. **Table II — Real UCI Donor Return Benchmark (5-fold CV)**
   ```powershell
   Invoke-RestMethod "http://localhost:1027/api/ml/donor/benchmark"
   ```
   (or offline: `python ml_service/data/kaggle_loader.py --csv ml_service/data/transfusion.csv`)
3. **Table III — Differential Privacy Trade-off (500 Monte Carlo trials)**
   ```powershell
   Invoke-RestMethod "http://localhost:1027/api/ml/evaluation/privacy-utility?trials=500"
   ```
4. **Live Demand Forecast Readiness**
   ```powershell
   Invoke-RestMethod "http://localhost:1027/api/ml/data-status"
   ```
5. **Compile LaTeX**
   Upload `ieee_paper/sricare_ieee_paper.tex` to Overleaf, fill in author names & affiliation (`\TBD{...}`), and compile with `pdfLaTeX`.
