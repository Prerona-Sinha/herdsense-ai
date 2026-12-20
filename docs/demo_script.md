# HerdSense AI — 3-Minute Hackathon Pitch & Demo Script

## 0:00 – 0:30 | Hook & Problem
- Livestock illness, heat stress, and poor barn air quality cause major losses for farmers — often detected too late.
- Most commercial solutions need expensive proprietary collars and paid cloud subscriptions.
- **HerdSense AI** shows how a lightweight, **100% local AI + IoT** stack can monitor **cattle, goats, sheep, and poultry** together with early, explainable warnings.

## 0:30 – 1:15 | Dashboard Tour (Overview Page)
1. Point to the **KPI cards** and **Health Status by Species** stacked chart.
2. Highlight the realistic distinction: **individual tracking** for cattle/goats/sheep vs. **flock/coop tracking** (including NH₃/air-quality proxy) for poultry.
3. Click **Cattle Fever** or **Poultry Ammonia Spike** in the *Live Hackathon Demo Controls* bar — show the risk score and active alert update within seconds.

## 1:15 – 2:00 | Explainable AI & Detail Drill-Down
1. Open the flagged animal/coop detail page.
2. Point out the **red anomaly dots** outside the green **healthy baseline band** on the Recharts time-series graphs.
3. Show the **Explainability panel** (z-score deviations vs. species norm) — judges love that it isn't just a black-box score!

## 2:00 – 2:35 | AI Models Page
1. Open **AI Models** in the sidebar.
2. Explain **why 4 separate Isolation Forest models**: a healthy chicken (~41.2°C, ~275 bpm) would look completely anomalous next to a cow (~38.6°C, ~66 bpm).
3. Show validation **Precision / Recall / F1** on held-out synthetic faults. Mention the **Retrain All Models** button.

## 2:35 – 3:00 | Wrap-up & Future Scope
- Runs offline on SQLite + FastAPI + React + Scikit-learn.
- Future scope: ESP32/LoRaWAN hardware sensors, MQTT ingestion, offline mobile SMS/push alerts, and field-collected veterinary datasets.

## Likely Judge Questions
- **Why Isolation Forest instead of deep learning?** Fast, unsupervised (doesn't require thousands of labeled sick-animal records), runs on a cheap laptop/edge device, and pairs cleanly with z-score explainability.
- **How do you prevent alert spam?** Cooldown/deduplication window per unit + severity escalation (`watch` vs. `critical`).
- **How do you handle poultry differently?** Flock/coop sentinel telemetry plus barn humidity and ammonia proxy (`air_quality_ppm`).
