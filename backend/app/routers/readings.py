"""Sensor telemetry ingestion (single + batch) and historical query endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Animal, SensorReading, utc_now
from app.schemas import (
    ReadingBatchCreate,
    ReadingCreate,
    ReadingIngestResult,
    ReadingResponse,
)
from app.services.alert_service import process_reading_and_alerts
from app.services.anomaly_service import detector_service

router = APIRouter(prefix="/api/readings", tags=["Telemetry"])


def _resolve_animal(db: Session, payload: ReadingCreate) -> Animal:
    if payload.animal_id is not None:
        animal = db.query(Animal).filter(Animal.id == payload.animal_id).first()
    elif payload.tag_id:
        animal = db.query(Animal).filter(Animal.tag_id == payload.tag_id.strip().upper()).first()
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Each reading must include either 'animal_id' or 'tag_id'.",
        )
    if not animal:
        raise HTTPException(status_code=404, detail="Target animal or flock not found.")
    return animal


def ingest_single_reading(
    db: Session,
    payload: ReadingCreate,
    respect_cooldown: bool = True,
) -> ReadingIngestResult:
    animal = _resolve_animal(db, payload)
    raw = payload.model_dump()
    scoring = detector_service.score_reading(animal.species, raw)

    ts = payload.timestamp.replace(tzinfo=None) if payload.timestamp else utc_now()
    reading = SensorReading(
        animal_id=animal.id,
        timestamp=ts,
        body_temp_c=payload.body_temp_c,
        heart_rate_bpm=payload.heart_rate_bpm,
        activity_index=payload.activity_index,
        intake_or_rumination=payload.intake_or_rumination,
        ambient_temp_c=payload.ambient_temp_c,
        humidity_pct=payload.humidity_pct,
        air_quality_ppm=payload.air_quality_ppm,
        is_anomaly=1 if scoring["is_anomaly"] else 0,
        anomaly_score=scoring["anomaly_score"],
        risk_score=scoring["risk_score"],
        scenario_label=payload.scenario_label,
    )
    db.add(reading)
    db.flush()

    alert = process_reading_and_alerts(
        db=db,
        animal=animal,
        reading=reading,
        scoring=scoring,
        respect_cooldown=respect_cooldown,
    )
    db.commit()
    db.refresh(reading)
    db.refresh(animal)

    return ReadingIngestResult(
        reading=ReadingResponse.model_validate(reading),
        animal_status=animal.status,
        top_factors=scoring["top_factors"],
        alert_created=alert is not None,
        alert_id=alert.id if alert else None,
    )


@router.get("", response_model=List[ReadingResponse])
def list_readings(
    animal_id: Optional[int] = Query(default=None),
    species: Optional[str] = Query(default=None),
    anomalies_only: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(SensorReading)
    if animal_id is not None:
        query = query.filter(SensorReading.animal_id == animal_id)
    if species and species != "all":
        query = query.join(Animal, Animal.id == SensorReading.animal_id).filter(
            Animal.species == species.lower()
        )
    if anomalies_only:
        query = query.filter(SensorReading.is_anomaly == 1)

    rows = query.order_by(desc(SensorReading.timestamp), desc(SensorReading.id)).limit(limit).all()
    return [ReadingResponse.model_validate(r) for r in reversed(rows)]


@router.post("", response_model=ReadingIngestResult, status_code=status.HTTP_201_CREATED)
def create_reading(payload: ReadingCreate, db: Session = Depends(get_db)):
    return ingest_single_reading(db, payload, respect_cooldown=True)


@router.post("/batch", status_code=status.HTTP_201_CREATED)
def create_reading_batch(payload: ReadingBatchCreate, db: Session = Depends(get_db)):
    ingested = 0
    anomalies = 0
    alerts_created = 0
    for item in payload.readings:
        result = ingest_single_reading(db, item, respect_cooldown=True)
        ingested += 1
        if result.reading.is_anomaly:
            anomalies += 1
        if result.alert_created:
            alerts_created += 1

    return {
        "ingested": ingested,
        "anomalies": anomalies,
        "alerts_created": alerts_created,
    }
