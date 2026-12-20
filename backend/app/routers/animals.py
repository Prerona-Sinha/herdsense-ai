"""CRUD endpoints for individual animals (cattle/goat/sheep) and poultry flocks."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Alert, Animal, SensorReading
from app.schemas import (
    AnimalCreate,
    AnimalDetailResponse,
    AnimalResponse,
    AnimalUpdate,
    ReadingResponse,
)
from app.services.alert_service import serialize_alert
from app.services.anomaly_service import detector_service
from app.species_config import SPECIES_PROFILES

router = APIRouter(prefix="/api/animals", tags=["Livestock"])


def _to_animal_response(db: Session, animal: Animal) -> AnimalResponse:
    latest = (
        db.query(SensorReading)
        .filter(SensorReading.animal_id == animal.id)
        .order_by(desc(SensorReading.timestamp), desc(SensorReading.id))
        .first()
    )
    active_count = (
        db.query(Alert)
        .filter(Alert.animal_id == animal.id, Alert.status.in_(["active", "acknowledged"]))
        .count()
    )
    return AnimalResponse(
        id=animal.id,
        tag_id=animal.tag_id,
        name=animal.name,
        species=animal.species,
        tracking_mode=animal.tracking_mode,
        barn_zone=animal.barn_zone,
        flock_size=animal.flock_size,
        age_months=animal.age_months,
        weight_kg=animal.weight_kg,
        status=animal.status,
        created_at=animal.created_at,
        latest_reading=ReadingResponse.model_validate(latest) if latest else None,
        active_alert_count=active_count,
    )


@router.get("", response_model=List[AnimalResponse])
def list_animals(
    species: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Animal)
    if species and species != "all":
        query = query.filter(Animal.species == species.lower())
    if status_filter and status_filter != "all":
        query = query.filter(Animal.status == status_filter.lower())
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            (Animal.name.ilike(pattern))
            | (Animal.tag_id.ilike(pattern))
            | (Animal.barn_zone.ilike(pattern))
        )

    animals = query.order_by(Animal.species, Animal.tag_id).all()
    return [_to_animal_response(db, a) for a in animals]


@router.post("", response_model=AnimalResponse, status_code=status.HTTP_201_CREATED)
def create_animal(payload: AnimalCreate, db: Session = Depends(get_db)):
    existing = db.query(Animal).filter(Animal.tag_id == payload.tag_id.strip().upper()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Tag ID '{payload.tag_id}' is already registered.",
        )

    profile = SPECIES_PROFILES[payload.species]
    animal = Animal(
        tag_id=payload.tag_id.strip().upper(),
        name=payload.name.strip(),
        species=payload.species,
        tracking_mode=profile["tracking_mode"],
        barn_zone=payload.barn_zone.strip(),
        flock_size=payload.flock_size or profile["default_flock_size"],
        age_months=payload.age_months or profile["default_age_months"],
        weight_kg=payload.weight_kg or profile["default_weight_kg"],
        status="healthy",
    )
    db.add(animal)
    db.commit()
    db.refresh(animal)
    return _to_animal_response(db, animal)


@router.get("/{animal_id}", response_model=AnimalDetailResponse)
def get_animal_detail(
    animal_id: int,
    limit: int = Query(default=60, ge=5, le=200),
    db: Session = Depends(get_db),
):
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    if not animal:
        raise HTTPException(status_code=404, detail="Animal or flock not found.")

    profile = SPECIES_PROFILES[animal.species]
    readings_desc = (
        db.query(SensorReading)
        .filter(SensorReading.animal_id == animal.id)
        .order_by(desc(SensorReading.timestamp), desc(SensorReading.id))
        .limit(limit)
        .all()
    )
    recent_readings = list(reversed(readings_desc))
    latest = readings_desc[0] if readings_desc else None

    latest_factors = []
    if latest:
        score_info = detector_service.score_reading(
            animal.species,
            {
                "body_temp_c": latest.body_temp_c,
                "heart_rate_bpm": latest.heart_rate_bpm,
                "activity_index": latest.activity_index,
                "intake_or_rumination": latest.intake_or_rumination,
                "ambient_temp_c": latest.ambient_temp_c,
                "humidity_pct": latest.humidity_pct,
                "air_quality_ppm": latest.air_quality_ppm,
            },
        )
        latest_factors = score_info["top_factors"]

    alerts = (
        db.query(Alert)
        .filter(Alert.animal_id == animal.id)
        .order_by(desc(Alert.created_at), desc(Alert.id))
        .limit(30)
        .all()
    )
    active_count = sum(1 for a in alerts if a.status in ("active", "acknowledged"))

    return AnimalDetailResponse(
        id=animal.id,
        tag_id=animal.tag_id,
        name=animal.name,
        species=animal.species,
        tracking_mode=animal.tracking_mode,
        barn_zone=animal.barn_zone,
        flock_size=animal.flock_size,
        age_months=animal.age_months,
        weight_kg=animal.weight_kg,
        status=animal.status,
        created_at=animal.created_at,
        latest_reading=ReadingResponse.model_validate(latest) if latest else None,
        active_alert_count=active_count,
        species_ranges=profile["ranges"],
        secondary_metric_label=profile["secondary_metric_label"],
        secondary_metric_unit=profile["secondary_metric_unit"],
        uses_air_quality=profile["uses_air_quality"],
        recent_readings=[ReadingResponse.model_validate(r) for r in recent_readings],
        alerts=[serialize_alert(a) for a in alerts],
        latest_factors=latest_factors,
    )


@router.put("/{animal_id}", response_model=AnimalResponse)
def update_animal(animal_id: int, payload: AnimalUpdate, db: Session = Depends(get_db)):
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    if not animal:
        raise HTTPException(status_code=404, detail="Animal or flock not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(animal, field, value)

    db.commit()
    db.refresh(animal)
    return _to_animal_response(db, animal)


@router.delete("/{animal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_animal(animal_id: int, db: Session = Depends(get_db)):
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    if not animal:
        raise HTTPException(status_code=404, detail="Animal or flock not found.")
    db.delete(animal)
    db.commit()
    return None
