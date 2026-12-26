# SriCare — IEEE Poster Paper Manuscript (Word-Template Ready, Original & Low-Similarity Draft)

> **Target Track:** SSP1: Poster Presentation Track (4–6 pages, Standard IEEE Conference Format)
> **How to use this file with the IEEE Word Template:**
> 1. Download the official IEEE Conference Word Template (A4 or US Letter as required by your conference).
> 2. **Delete ALL red/instructional template text** before pasting (leaving template text triggers automatic rejection and raises similarity scores).
> 3. Paste each section below into the corresponding Word style (`paper title`, `Abstract`, `Keywords`, `Heading 1`, `Heading 2`, `table head`, `figure caption`, `Heading 5`, `references`).
> 4. Replace `[Bracketed Placeholders]` with your actual author names, affiliation, and verified reference author lists.

---

## Paper Title *(use style: paper title)*

SriCare: An Explainable Multi-Criteria Blood Donor Matching and Privacy-Aware Forecasting Platform

*(Note: No subtitles, symbols, or footnotes in the title. Capitalize major words; lowercase articles/prepositions like "and" and "in".)*

---

## Authors and Affiliations *(use style: Author)*

**1st Given Name Surname**
Dept. of [Your Department]
[Your College / University Name]
[City, India]
[email@institution.edu or ORCID]

**2nd Given Name Surname**
Dept. of [Your Department]
[Your College / University Name]
[City, India]
[email@institution.edu or ORCID]

*(If fewer than 6 authors, follow Section IV-A of the IEEE template: highlight all author lines, change the Columns count on the MS Word toolbar, and delete unused author blocks.)*

---

## Abstract *(use style: Abstract — italic, followed by em-dash)*

*Abstract*—Emergency transfusion workflows often stall because donor registries, hospital stock logs, and patient records reside in isolated systems. Conventional digital directories typically sort candidates solely by straight-line proximity for an exact blood type, overlooking compatible ABO/Rh substitutes, donor reliability, road detours, and future demand spikes. This poster paper introduces **SriCare**, a unified web-based blood donation and health-record prototype that integrates four decision-support capabilities: (1) **OptiMatch**, a six-criteria donor and blood-bank ranking model with urgency-dependent weights and exact additive feature attributions; (2) **road-network dispatch routing** via the Open Source Routing Machine (OSRM), delivering turn-by-turn driving geometry, travel-time estimates, and external navigation handoff; (3) **hybrid demand forecasting** combining an `XGBRegressor` pipeline validated on 38,305 public Ministry of Health Malaysia records ($R^2 = 0.77\text{--}0.89$) with a transparent seasonal baseline fallback when local hospital history is sparse; and (4) **Laplace differential privacy** ($\epsilon$-DP) for cross-institution aggregate reporting alongside a multilingual (English, Hindi, Telugu) voice assistant and OCR medical report reader. Evaluated on a live MySQL instance containing 230 donors and 9 blood banks, OptiMatch expands the mean eligible candidate pool from 15.5 to 52.8 ($3.4\times$) and halves emergency top-1 distance from 1.34 km to 0.68 km at ~41 ms latency, while Laplace DP limits donor-count error to 0.88 donors (0.38%) at $\epsilon = 1.0$.

*Keywords*—blood donor matching, explainable AI, multi-criteria ranking, road-network routing, demand forecasting, differential privacy, multilingual mHealth

---

## I. INTRODUCTION *(Heading 1)*

Securing compatible blood within tight clinical windows is essential for trauma resuscitation, major surgery, obstetric hemorrhage, and chronic transfusion care. Despite widespread smartphone adoption, coordination between patients, voluntary donors, blood banks, and hospitals remains largely manual, relying on phone calls and fragmented spreadsheets.

Existing academic and community blood-locator prototypes [1]–[4] demonstrate basic geolocation filtering, yet five operational limitations restrict their real-world utility:

1. **Rigid exact-group proximity sorting:** Ranking candidates strictly by straight-line distance for an identical blood group ignores clinically safe ABO/Rh substitutes, donor responsiveness, and available unit depth.
2. **Opaque prioritization:** Most platforms display an ordered list without explaining why one donor or blood bank outranks another.
3. **Misleading Euclidean dispatch lines:** Straight-line map overlays fail to reflect one-way streets, river crossings, and urban detours, distorting travel-time expectations.
4. **Synthetic or reactive inventory analytics:** Static low-stock alerts cannot anticipate seasonal surges, while forecasting models trained on fabricated hospital rows risk unreliable operational guidance.
5. **Monolingual interfaces:** English-only dashboards create barriers for regional-language patients and voluntary donors.

To investigate how these challenges can be addressed within a single deployable architecture, we present **SriCare**, a full-stack prototype built with React/TypeScript, Spring Boot (Java 21), MySQL 8.0, and a FastAPI Python machine-learning service. As an early-stage poster contribution, this paper makes four focused contributions:
- A six-criteria ABO/Rh-aware ranking algorithm (**OptiMatch**) paired with analytical additive explanations and a five-variant ablation study.
- Integrated **OSRM road-network routing** triggered upon donor acceptance, reporting driving distance, estimated time of arrival (ETA), detour ratio, and one-tap Google Maps handoff.
- A **strict real-data forecasting policy** that validates `XGBRegressor` on public 20-year Ministry of Health Malaysia data while refusing to synthesize local training rows, falling back cleanly to a labeled seasonal coverage estimate.
- **Laplace $\epsilon$-DP aggregate reporting** evaluated via 500-trial Monte Carlo simulation, embedded within a five-role multilingual (English, Hindi, Telugu) portal with OCR-assisted lab report interpretation.

---

## II. RELATED WORK *(Heading 1)*

### A. Digital Blood Coordination Platforms *(Heading 2)*
Recent conference prototypes—including OBMS [1], BloodBond [2], Smart Blood Donor Locator [3], and mobile geolocation registries [4]—have explored map-based donor discovery and hospital stock views. While effective for basic directory lookup, these systems generally treat matching as a nearest-neighbor query and omit explainable multi-criteria scoring, road-network routing, and privacy-preserving cross-bank analytics.

### B. Donor Retention Modeling and Explainability *(Heading 2)*
Yeh et al. [5] established the Blood Transfusion Service Center benchmark (UCI ID 176, 748 records) using Recency, Frequency, Monetary, and Time (RFMT) features to model historical donor return propensity. For decision transparency, additive attribution frameworks such as SHAP [6] decompose predictions into per-feature contributions. Because OptiMatch computes a normalized linear-weighted utility, exact feature attributions can be derived analytically without sampling overhead.

---

## III. SYSTEM ARCHITECTURE *(Heading 1)*

SriCare is organized into four decoupled tiers backed by a shared relational schema:

1. **Presentation Tier (React 19, TypeScript, Tailwind CSS v4, Leaflet):** Provides role-tailored views for Patients, Donors, Blood Banks, Hospitals, and Administrators. Key interactive components include an OptiMatch-versus-Baseline toggle with per-criterion attribution bars, a dual-layer OSRM `RouteMap`, demand forecast cards, a privacy-utility trade-off explorer, moderated donation camp banners, and a multilingual voice/OCR assistant.
2. **Application Tier (Spring Boot 4.1, Java 21, port 1027):** Exposes REST endpoints for authentication (BCrypt hashing and JWT), transactional donor-response logging (`donor_request_responses`), camp moderation, and `/api/ml/*` analytics orchestration.
3. **Machine Learning Service (FastAPI, Python 3.11, port 8001):** Executes 5-fold cross-validated donor-propensity benchmarking on `transfusion.csv` and enforces a strict data-sufficiency gate (at least 90 calendar days and 30 active demand days in `sricare.blood_requests`) before training `XGBRegressor` demand models.
4. **Data Tier (MySQL 8.0):** Persists `users`, `donors` (230 profiles), `blood_banks` (9 core banks plus 22 verified regional entries across Andhra Pradesh), `blood_stock` (39 lots, 498 units), `blood_requests`, `donor_request_responses`, `patient_records`, and `donation_camps`.

*Implementation Note:* In the current research prototype, role-based navigation is enforced on the client side; full stateless JWT filter enforcement across every backend endpoint is scheduled for production hardening.

*(Poster Tip: Insert your System Architecture diagram here as **Fig. 1**, spanning one or two columns, with the caption below the figure using the `figure caption` style: "Fig. 1. Four-tier architecture of the SriCare platform.")*

---

## IV. METHODOLOGY *(Heading 1)*

### A. OptiMatch: Six-Criteria Ranking and Exact Attribution *(Heading 2)*
Given a requested blood group $g_r$, patient coordinates $(\phi_p, \lambda_p)$, and urgency level $u \in \{\text{routine}, \text{urgent}, \text{emergency}\}$, SriCare first filters candidates belonging to the clinically compatible donor set $\mathcal{C}(g_r)$ (for example, $\mathcal{C}(\text{O-}) = \{\text{O-}\}$, whereas $\mathcal{C}(\text{AB+})$ includes all eight ABO/Rh groups). Eligible human donors must be marked available, report no disqualifying chronic conditions, and have at least 90 days elapsed since their previous donation ($\Delta t_i \ge 90$).

Each candidate $i$ at Haversine distance $d_i$ (km) is scored across six normalized sub-metrics in $[0, 1]$:

$$s_{\text{dist}}(i) = \exp(-d_i / 15.0) \quad (1)$$

$$s_{\text{compat}}(i) = \begin{cases} 1.0, & g_i = g_r \text{ (exact match)} \\ 0.72, & g_i \in \mathcal{C}(g_r) \setminus \{g_r\} \end{cases} \quad (2)$$

$$s_{\text{rank}}(i) \in \{0.48\text{ (Bronze)}, 0.72\text{ (Silver)}, 1.0\text{ (Gold)}\} \quad (3)$$

$$s_{\text{avail}}(i) = \begin{cases} \min(1, u_i / 15), & \text{blood bank (}u_i\text{ units)} \\ \min\left(1, 0.35 + 0.65\frac{\Delta t_i - 90}{180}\right), & \text{donor (}\Delta t_i \ge 90\text{)} \end{cases} \quad (4)$$

$$s_{\text{rarity}}(i) = r(g_i) \in [0.35, 1.0] \quad (5)$$

where $s_{\text{resp}}(i)$ combines smoothed historical acceptance rates with a distance-loyalty prior. The composite score $S(i \mid u) \in [0, 100]$ is computed as:

$$S(i \mid u) = 100 \sum_{m \in \mathcal{M}} w_m(u)\, s_m(i), \quad \sum_{m \in \mathcal{M}} w_m(u) = 1 \quad (6)$$

Emergency urgency elevates the distance weight ($w_{\text{dist}} = 0.34$) to favor immediate arrival, whereas routine requests place greater emphasis on exact compatibility and donor reliability. For transparency, each candidate's percentage explanation $\alpha_m(i)$ is obtained analytically as:

$$\alpha_m(i) = \frac{w_m(u)\, s_m(i)}{\sum_{k \in \mathcal{M}} w_k(u)\, s_k(i)} \times 100\% \quad (7)$$

### B. Road-Network Dispatch Routing *(Heading 2)*
Once a donor accepts a request, SriCare queries the OSRM driving service to retrieve a GeoJSON road polyline, actual driving distance $d_{\text{road}}$, travel duration, and maneuver instructions. The map renders a dual-layer route line, computes the urban detour ratio $\rho = d_{\text{road}} / d_{\text{Haversine}}$, and provides a one-tap Google Maps navigation launch. In a live Hyderabad dispatch test from $(17.4420, 78.4995)$ to $(17.4126, 78.4483)$, OSRM returned 316 geometry points, 20 turn-by-turn steps, $9.01\text{ km}$ road distance, and an $11.7\text{ min}$ ETA. If OSRM is unreachable, the UI degrades gracefully to a dashed direct line while keeping the external navigation link active.

### C. Hybrid Real-Data Forecasting and Adaptive Inventory Policy *(Heading 2)*
To prevent misleading forecasts on newly deployed databases, the FastAPI service checks whether `sricare.blood_requests` contains at least 90 calendar days and 30 non-zero demand days. When satisfied, it trains an `XGBRegressor` using calendar indicators, lag features $(1, 7, 14, 28)$, and rolling means $(7, 14, 28)$ with 90% residual prediction intervals. When local history is below threshold (as in the current 3-request, 4-day prototype snapshot), the ML service returns HTTP 422 rather than fabricating rows, and Spring Boot displays a clearly tagged `BASELINE_ESTIMATE` using seasonal stock-coverage heuristics. Inventory coverage triggers four operational states per bank and blood group: `EMERGENCY_TRANSFER`, `MOBILIZE_DONORS`, `STALE_UPDATE_ALERT` ($\ge 10\text{ h}$ since last update), and `NORMAL`.

### D. Differential Privacy and Multimodal Assistance *(Heading 2)*
Cross-bank aggregate statistics $c$ are protected against individual donor inference using Laplace noise with sensitivity $1$:

$$\tilde{c} = \max\big(0, \mathrm{round}(c + \mathrm{Lap}(1/\epsilon))\big) \quad (8)$$

Administrators can adjust $\epsilon \in [0.2, 5.0]$ interactively. Complementing the core workflow, SriCare embeds an **AI Medical Report Reader** using local RapidOCR to extract and flag 14 clinical biomarkers (e.g., CBC, HbA1c, lipid, liver, and thyroid panels) and supports voice-enabled Q&A in English, Hindi, and Telugu.

---

## V. PROTOTYPE EVALUATION AND PRELIMINARY RESULTS *(Heading 1)*

All experiments below were executed directly against the live MySQL database (230 donors, 9 blood banks, 498 blood units) and public benchmark datasets.

### A. OptiMatch Ablation Study *(Heading 2)*
Querying `/api/ml/evaluation/ablation` from reference coordinate $(17.4399, 78.4983)$ across all eight blood groups yields the results in Table I.

**TABLE I. LIVE MATCHING ABLATION STUDY (230 DONORS, 9 BLOOD BANKS, 8 GROUPS)** *(use style: table head)*

| Configuration | Cov. (%) | Avg. Cand. | Top-1 Dist (km) | Top-1 Score | Cross-Match (%) | Lat. (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Distance-Only (Exact) | 100.0 | 15.5 | 1.34 | 88.1 | 0.0 | 63.85 |
| Distance + Compat. | 100.0 | 52.8 | 0.00 | 86.6 | 37.5 | 52.72 |
| OptiMatch (Routine) | 100.0 | 52.8 | 1.38 | 88.4 | 0.0 | 42.41 |
| OptiMatch (Urgent) | 100.0 | 52.8 | 1.03 | 88.7 | 12.5 | 41.43 |
| OptiMatch (Emergency) | 100.0 | 52.8 | 0.68 | 89.7 | 25.0 | 40.80 |

Two trends emerge from Table I: (1) incorporating ABO/Rh compatibility increases the average eligible candidate pool by $3.4\times$ (from 15.5 to 52.8); and (2) urgency-aware weighting reduces emergency top-1 distance by $49.3\%$ relative to the exact-group baseline (1.34 km to 0.68 km) while keeping mean query latency near 41 ms.

### B. Donor Return Propensity on Real UCI Data *(Heading 2)*
Table II summarizes 5-fold stratified cross-validation on the UCI Blood Transfusion Service Center dataset ($n = 748$, 23.8% positive class) [5] using RFMT features plus engineered donation-rate and recency-ratio attributes.

**TABLE II. DONOR RETURN PREDICTION (5-FOLD CV ON UCI `transfusion.csv`, $n = 748$)** *(use style: table head)*

| Model | Acc. | Prec. | Rec. | F1 | ROC-AUC |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression | **0.7888** | **0.6700** | 0.2133 | 0.3168 | **0.7578** |
| Random Forest (bal.) | 0.7526 | 0.4930 | **0.4108** | **0.4416** | 0.6915 |
| Gradient Boosting | 0.7714 | 0.5448 | 0.3205 | 0.4009 | 0.7210 |
| XGBoost | 0.7834 | 0.5791 | 0.3602 | 0.4414 | 0.7432 |

While Logistic Regression achieves the highest accuracy (0.7888) and ROC-AUC (0.7578), XGBoost provides the most balanced precision-recall trade-off (0.4414 F1, 0.7432 ROC-AUC). Note that this benchmark evaluates historical re-donation propensity rather than per-request emergency acceptance.

### C. Privacy–Utility Trade-off Under Laplace DP *(Heading 2)*
Running 500 Monte Carlo trials per privacy budget $\epsilon$ on live database counts (230 donors, 498 units) produces Table III.

**TABLE III. LAPLACE $\epsilon$-DP PRIVACY–UTILITY TRADE-OFF (500 TRIALS PER $\epsilon$)** *(use style: table head)*

| $\epsilon$ | Laplace $\sigma$ | Donor MAE | Donor RMSE | Rel. Err. | Stock MAE |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 0.2 | 7.07 | 5.36 | 7.74 | 2.33% | 4.93 |
| 0.5 | 2.83 | 1.95 | 2.86 | 0.85% | 2.11 |
| 1.0 | 1.41 | 0.88 | 1.36 | 0.38% | 0.97 |
| 2.0 | 0.71 | 0.39 | 0.70 | 0.17% | 0.40 |
| 5.0 | 0.28 | 0.10 | 0.32 | 0.05% | 0.10 |

At the default setting ($\epsilon = 1.0$), donor-count error stays below one donor (0.88 MAE, 0.38% relative error), demonstrating practical utility for regional dashboards without exposing individual records.

### D. External Time-Series Validation (MoH Malaysia, CC BY 4.0) *(Heading 2)*
To verify the exact `XGBRegressor` lag/rolling pipeline on real daily donation volumes, we evaluated a strict 90-day chronological holdout (2026-09-24 to 2026-12-22, trained on 1,708 prior days) over the official Ministry of Health Malaysia dataset (38,305 rows, 2006–2026).

**TABLE IV. XGBOOST 90-DAY HOLDOUT VALIDATION ON MOH-MALAYSIA DAILY DONATIONS** *(use style: table head)*

| Group | Avg./Day | MAE | RMSE | MAPE | $R^2$ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| ALL | 1616.69 | 150.50 | 199.90 | 10.10% | 0.8727 |
| O | 687.37 | 68.33 | 88.27 | 10.99% | 0.8741 |
| A | 399.18 | 37.10 | 48.18 | 10.21% | **0.8873** |
| B | 435.69 | 43.03 | 54.76 | 10.74% | 0.8515 |
| AB | 94.33 | 11.62 | 14.74 | 13.81% | 0.7705 |

Across all blood groups, the pipeline achieves $R^2$ between 0.7705 (AB) and 0.8873 (A), confirming predictive stability when sufficient longitudinal data are available.

---

## VI. CONCLUSION AND FUTURE WORK *(Heading 1)*

SriCare demonstrates that six-criteria explainable blood donor matching, OSRM road-network dispatch routing, real-data XGBoost forecasting with honest baseline fallback, differential-privacy aggregate analytics, and multilingual OCR/voice assistance can operate cohesively inside a single prototype. Planned next steps include enforcing stateless JWT filters across all backend routes, validating local XGBoost demand models once $\ge 90$ days of live hospital requests accumulate, training request-acceptance predictors on logged `donor_request_responses` data, and integrating live traffic-aware routing.

---

## ACKNOWLEDGMENT *(Heading 5 — no Roman numeral)*

The authors thank `[Department / Institution / Guide Name]` for guidance and laboratory support, and acknowledge the University of California Irvine Machine Learning Repository and the Ministry of Health Malaysia open data portal for making public transfusion and donation datasets available. *(Follow Section IV-C of the IEEE template: use American spelling "Acknowledgment" without an "e" after "g".)*

---

## REFERENCES *(Heading 5 — no Roman numeral)*

*(IMPORTANT FOR PLAGIARISM & IEEE COMPLIANCE: Replace `[Author(s)]` and `[Conference/Journal Name]` below by checking the exact metadata on IEEE Xplore for each document ID before final submission.)*

[1] [Author(s)], "Optimized Blood Matching System (OBMS)," in *[Conference Name]*, 2025, IEEE Xplore Doc. 11280584.
[2] [Author(s)], "BloodBond: Locality-Based Blood Donation and Hospital Dashboard," in *[Conference Name]*, 2024, IEEE Xplore Doc. 10774694.
[3] [Author(s)], "Smart Blood Donor Locator for Disaster Response," in *[Conference Name]*, 2023, IEEE Xplore Doc. 10465383.
[4] [Author(s)], "Blood Donor Management System," in *[Conference Name]*, 2022, IEEE Xplore Doc. 09917630.
[5] I.-C. Yeh, K.-J. Yang, and T.-M. Ting, "Knowledge discovery on RFM model using Bernoulli sequence," *Expert Systems with Applications*, vol. 36, no. 3, pp. 5866–5871, 2009.
[6] S. M. Lundberg and S.-I. Lee, "A unified approach to interpreting model predictions," in *Proc. Adv. Neural Inf. Process. Syst. (NeurIPS)*, 2017, pp. 4765–4774.
