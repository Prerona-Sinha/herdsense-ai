"""Endpoints for viewing Isolation Forest model metrics and retraining on demand."""

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ModelMetadata
from app.schemas import ModelMetadataResponse
from app.services.anomaly_service import detector_service
from app.species_config import SPECIES_PROFILES
from ml.train_models import train_all_models

router = APIRouter(prefix="/api/models", tags=["ML Models"])


@router.get("/status", response_model=List[ModelMetadataResponse])
def get_model_status(db: Session = Depends(get_db)):
    rows = db.query(ModelMetadata).order_by(ModelMetadata.species).all()
    results = []
    for row in rows:
        profile = SPECIES_PROFILES.get(row.species, {})
        results.append(
            ModelMetadataResponse(
                species=row.species,
                display_name=profile.get("display_name", row.species.title()),
                model_version=row.model_version,
                training_samples=row.training_samples,
                contamination=row.contamination,
                validation_precision=row.validation_precision,
                validation_recall=row.validation_recall,
                validation_f1=row.validation_f1,
                trained_at=row.trained_at,
                artifact_loaded=detector_service.is_loaded(row.species),
            )
        )
    return results


@router.post("/retrain", response_model=List[ModelMetadataResponse])
def retrain_models(db: Session = Depends(get_db)):
    train_all_models(persist_metadata=True)
    detector_service.load_models(auto_train_if_missing=False)
    return get_model_status(db)
