"""Application configuration loaded from environment variables with local defaults."""

from pathlib import Path
import os

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_DB_PATH = BASE_DIR / "herdsense.db"
DATABASE_URL = os.getenv("HERDSENSE_DB_URL", f"sqlite:///{DEFAULT_DB_PATH.as_posix()}")

ML_ARTIFACTS_DIR = BASE_DIR / "ml" / "artifacts"
ML_ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

ALERT_COOLDOWN_SECONDS = int(os.getenv("HERDSENSE_ALERT_COOLDOWN_SECONDS", "60"))
APP_ENV = os.getenv("HERDSENSE_ENV", "development")

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

# Risk score thresholds (0-100 scale)
WATCH_RISK_THRESHOLD = 55.0
CRITICAL_RISK_THRESHOLD = 78.0
