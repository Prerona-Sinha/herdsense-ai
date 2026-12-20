# HerdSense AI

**AI-powered, IoT-based livestock health surveillance platform** supporting **cattle, goats, sheep, and poultry** — built to run **100% locally** with zero paid APIs, cloud services, or physical hardware.

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Python FastAPI, SQLAlchemy, Pydantic
- **Database:** SQLite (WAL mode for smooth concurrent reads/writes)
- **Machine Learning:** Scikit-learn (`IsolationForest` + `StandardScaler`, one model per species)
- **IoT Simulation:** Python virtual sensor simulator (`requests`)

## Key Features
- **Biologically Realistic Multi-Species Support:** Individual tracking for cattle, goats, and sheep; flock/coop tracking (including NH₃/air-quality proxy) for poultry.
- **Per-Species Isolation Forest Models:** Avoids cross-species false alarms by training four dedicated anomaly detectors with species-specific healthy baselines.
- **Explainable Alerts:** Every flagged alert shows top sensor deviations (z-scores vs. species norms), severity (*Watch* / *Critical*), and non-diagnostic recommended checks.
- **Live & Historical Recharts Visualizations:** Highlighted anomaly markers, healthy reference bands, 24-hour risk trends, and species health breakdown charts.
- **One-Click Demo Controls + Terminal Simulator:** Trigger fever, heat stress, lethargy, or poultry ammonia spikes either from the dashboard or the CLI simulator.

## Quick Start (Windows PowerShell)

### 1. Backend Setup
Using `uv` (recommended) or standard Python 3.10+:

```powershell
# Using uv:
uv venv --python 3.12 backend\.venv
uv pip install --python backend\.venv\Scripts\python.exe -r backend\requirements.txt

# OR using system Python:
python -m venv backend\.venv
backend\.venv\Scripts\pip install -r backend\requirements.txt
```

Train models and seed initial 24h demo data (optional — FastAPI also does this automatically on first startup!):

```powershell
cd backend
.\.venv\Scripts\python.exe -m ml.train_models
.\.venv\Scripts\python.exe -m scripts.seed_db
cd ..
```

Start FastAPI on `http://127.0.0.1:8000` (Swagger UI at `/docs`):

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup
In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:5173`** in your browser.

### 3. Virtual IoT Sensor Simulator (Optional — Live Stream)
In a third terminal:

```powershell
backend\.venv\Scripts\python.exe simulator\sensor_simulator.py --interval 4 --scenario normal
```

Useful demo scenarios:

```powershell
# Inject a fever outbreak into cattle
backend\.venv\Scripts\python.exe simulator\sensor_simulator.py --scenario fever --species cattle

# Simulate ammonia spike in Poultry Broiler Coop B
backend\.venv\Scripts\python.exe simulator\sensor_simulator.py --scenario coop_gas --target PLT-402

# Mixed random faults across the farm
backend\.venv\Scripts\python.exe simulator\sensor_simulator.py --scenario mixed --interval 3
```

### One-Command Launcher
Once dependencies are installed, you can launch Backend + Frontend together with:

```powershell
.\start_demo.ps1
```

## API Overview
Interactive documentation is available at `http://127.0.0.1:8000/docs`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service, DB & ML readiness |
| `GET` | `/api/dashboard/summary` | KPIs, species breakdown, 24h trend, open alerts |
| `GET/POST` | `/api/animals` | List or register livestock/flocks |
| `GET/PUT/DELETE` | `/api/animals/{id}` | Detailed telemetry, explainability, update, delete |
| `GET/POST` | `/api/readings` | Query history or ingest single reading |
| `POST` | `/api/readings/batch` | Batch telemetry ingestion (used by simulator) |
| `GET` | `/api/alerts` | Filterable alert list |
| `PATCH` | `/api/alerts/{id}` | Acknowledge or resolve an alert |
| `GET` | `/api/models/status` | Per-species model metrics & status |
| `POST` | `/api/models/retrain` | Retrain & hot-reload all 4 Isolation Forests |
| `POST` | `/api/demo/inject` | Inject controlled fault scenario |
| `POST` | `/api/demo/reset` | Reset herd & telemetry to clean seeded state |

## Smoke Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe
```

## Disclaimer
HerdSense AI provides simulated early-warning surveillance indicators for educational and hackathon demonstration purposes and is **not** a veterinary medical diagnosis tool.
