"""FastAPI application entrypoint for HerdSense AI."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import ALLOWED_ORIGINS
from app.database import Base, SessionLocal, engine
from app.routers import alerts, animals, dashboard, demo, me, ml_models, readings
from app.services.anomaly_service import detector_service
from app.species_config import SPECIES_PROFILES
from scripts.seed_db import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema, train/load ML models, and seed empty DB on startup."""
    Base.metadata.create_all(bind=engine)
    detector_service.load_models(auto_train_if_missing=True)

    db = SessionLocal()
    try:
        seed_database(db, reset=False)
    finally:
        db.close()

    yield


app = FastAPI(
    title="HerdSense AI API",
    description=(
        "Local AI-powered IoT livestock health surveillance platform supporting "
        "cattle, goats, sheep, and poultry with per-species Isolation Forest anomaly detection."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(animals.router)
app.include_router(readings.router)
app.include_router(alerts.router)
app.include_router(ml_models.router)
app.include_router(demo.router)
app.include_router(me.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "HerdSense AI",
        "models_loaded": detector_service.loaded_count,
        "supported_species": list(SPECIES_PROFILES.keys()),
    }


@app.get("/api/species", tags=["Metadata"])
def list_species_profiles():
    return SPECIES_PROFILES
