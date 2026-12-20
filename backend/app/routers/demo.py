"""Live hackathon demo controls: inject anomaly scenarios or reset the dataset."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Animal
from app.routers.readings import ingest_single_reading
from app.schemas import DemoInjectRequest, DemoInjectResponse, ReadingCreate
from ml.data_generator import generate_single_reading
from scripts.seed_db import seed_database

router = APIRouter(prefix="/api/demo", tags=["Demo Controls"])


@router.post("/inject", response_model=DemoInjectResponse)
def inject_demo_scenario(payload: DemoInjectRequest, db: Session = Depends(get_db)):
    animal = None
    if payload.animal_id is not None:
        animal = db.query(Animal).filter(Animal.id == payload.animal_id).first()
    elif payload.scenario == "coop_gas":
        animal = db.query(Animal).filter(Animal.species == "poultry").first()
    elif payload.species:
        animal = db.query(Animal).filter(Animal.species == payload.species).first()
    else:
        animal = db.query(Animal).first()

    if not animal:
        raise HTTPException(status_code=404, detail="No matching animal or flock found for demo injection.")

    sample = generate_single_reading(animal.species, scenario=payload.scenario)
    reading_payload = ReadingCreate(
        animal_id=animal.id,
        body_temp_c=sample["body_temp_c"],
        heart_rate_bpm=sample["heart_rate_bpm"],
        activity_index=sample["activity_index"],
        intake_or_rumination=sample["intake_or_rumination"],
        ambient_temp_c=sample["ambient_temp_c"],
        humidity_pct=sample["humidity_pct"],
        air_quality_ppm=sample.get("air_quality_ppm"),
        scenario_label=sample["scenario_label"],
    )
    result = ingest_single_reading(db, reading_payload, respect_cooldown=False)

    return DemoInjectResponse(
        message=f"Injected '{payload.scenario}' scenario for {animal.name} ({animal.tag_id}).",
        scenario=payload.scenario,
        animal_id=animal.id,
        animal_tag=animal.tag_id,
        animal_name=animal.name,
        species=animal.species,
        risk_score=result.reading.risk_score,
        is_anomaly=result.reading.is_anomaly,
        alert_created=result.alert_created,
        alert_id=result.alert_id,
    )


@router.post("/reset")
def reset_demo_data(db: Session = Depends(get_db)):
    summary = seed_database(db, reset=True)
    return {"message": "Demo data reset successfully.", **summary}
