"""Seed SQLite with a realistic multi-species demo herd and 24h of telemetry.

Run from backend/:
    python -m scripts.seed_db
"""

import numpy as np
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine
from app.models import Alert, Animal, SensorReading
from app.services.alert_service import process_reading_and_alerts, sync_animal_status
from app.services.anomaly_service import detector_service
from app.species_config import SPECIES_PROFILES
from ml.data_generator import generate_historical_timestamps, generate_single_reading

DEMO_HERD = [
    # Cattle (6 individuals)
    {"tag_id": "CAT-101", "name": "Bessie", "species": "cattle", "barn_zone": "Dairy Barn A", "age_months": 42, "weight_kg": 585},
    {"tag_id": "CAT-102", "name": "Clover", "species": "cattle", "barn_zone": "Dairy Barn A", "age_months": 36, "weight_kg": 540},
    {"tag_id": "CAT-103", "name": "Duke", "species": "cattle", "barn_zone": "Pasture North", "age_months": 48, "weight_kg": 680},
    {"tag_id": "CAT-104", "name": "Maple", "species": "cattle", "barn_zone": "Dairy Barn B", "age_months": 29, "weight_kg": 510},
    {"tag_id": "CAT-105", "name": "Bruno", "species": "cattle", "barn_zone": "Pasture North", "age_months": 38, "weight_kg": 640},
    {"tag_id": "CAT-106", "name": "Daisy", "species": "cattle", "barn_zone": "Dairy Barn B", "age_months": 31, "weight_kg": 525},
    # Goats (5 individuals)
    {"tag_id": "GOT-201", "name": "Willow", "species": "goat", "barn_zone": "Pen C1", "age_months": 19, "weight_kg": 44},
    {"tag_id": "GOT-202", "name": "Pepper", "species": "goat", "barn_zone": "Pen C1", "age_months": 24, "weight_kg": 49},
    {"tag_id": "GOT-203", "name": "Juniper", "species": "goat", "barn_zone": "Pen C2", "age_months": 16, "weight_kg": 39},
    {"tag_id": "GOT-204", "name": "Rocky", "species": "goat", "barn_zone": "Pen C2", "age_months": 28, "weight_kg": 54},
    {"tag_id": "GOT-205", "name": "Nutmeg", "species": "goat", "barn_zone": "Pen C1", "age_months": 21, "weight_kg": 46},
    # Sheep (4 individuals)
    {"tag_id": "SHP-301", "name": "Woolly", "species": "sheep", "barn_zone": "Field East", "age_months": 26, "weight_kg": 64},
    {"tag_id": "SHP-302", "name": "Cloud", "species": "sheep", "barn_zone": "Field East", "age_months": 22, "weight_kg": 59},
    {"tag_id": "SHP-303", "name": "Bramble", "species": "sheep", "barn_zone": "Field West", "age_months": 30, "weight_kg": 69},
    {"tag_id": "SHP-304", "name": "Hazel", "species": "sheep", "barn_zone": "Field West", "age_months": 18, "weight_kg": 55},
    # Poultry (3 flocks / coops)
    {"tag_id": "PLT-401", "name": "Layer Coop A", "species": "poultry", "barn_zone": "Coop House 1", "flock_size": 320, "age_months": 6, "weight_kg": 1.9},
    {"tag_id": "PLT-402", "name": "Broiler Coop B", "species": "poultry", "barn_zone": "Coop House 2", "flock_size": 450, "age_months": 2, "weight_kg": 2.3},
    {"tag_id": "PLT-403", "name": "Free-Range Coop C", "species": "poultry", "barn_zone": "Coop House 3", "flock_size": 210, "age_months": 5, "weight_kg": 2.1},
]

# Intentional recent scenarios so judges immediately see realistic active alerts on launch
SCRIPTED_RECENT_FAULTS = {
    "CAT-102": ("fever", 2),        # Clover: active fever alert
    "GOT-204": ("low_activity", 2), # Rocky: reduced activity/intake alert
    "PLT-402": ("coop_gas", 2),     # Broiler Coop B: ammonia/humidity spike
}


def seed_database(db: Session, reset: bool = False) -> dict:
    """Populate database with demo herd, 24h readings, and sample active alerts."""
    Base.metadata.create_all(bind=engine)
    detector_service.load_models(auto_train_if_missing=True)

    if reset:
        db.query(Alert).delete()
        db.query(SensorReading).delete()
        db.query(Animal).delete()
        db.commit()

    existing_count = db.query(Animal).count()
    if existing_count > 0 and not reset:
        return {"skipped": True, "animals": existing_count, "readings": db.query(SensorReading).count()}

    rng = np.random.default_rng(2026)
    readings_per_unit = 36  # 36 readings over last 24h (~every 40 min)
    timestamps = generate_historical_timestamps(count=readings_per_unit, span_hours=24)

    total_readings = 0
    total_alerts = 0

    for item in DEMO_HERD:
        profile = SPECIES_PROFILES[item["species"]]
        animal = Animal(
            tag_id=item["tag_id"],
            name=item["name"],
            species=item["species"],
            tracking_mode=profile["tracking_mode"],
            barn_zone=item["barn_zone"],
            flock_size=item.get("flock_size", profile["default_flock_size"]),
            age_months=item.get("age_months", profile["default_age_months"]),
            weight_kg=item.get("weight_kg", profile["default_weight_kg"]),
            status="healthy",
        )
        db.add(animal)
        db.flush()

        fault_spec = SCRIPTED_RECENT_FAULTS.get(animal.tag_id)

        for idx, ts in enumerate(timestamps):
            phase = (idx / readings_per_unit) * 2.0 * np.pi
            scenario = "normal"
            if fault_spec and idx >= readings_per_unit - fault_spec[1]:
                scenario = fault_spec[0]

            raw = generate_single_reading(animal.species, scenario=scenario, rng=rng, diurnal_phase=phase)
            scoring = detector_service.score_reading(animal.species, raw)

            reading = SensorReading(
                animal_id=animal.id,
                timestamp=ts,
                body_temp_c=raw["body_temp_c"],
                heart_rate_bpm=raw["heart_rate_bpm"],
                activity_index=raw["activity_index"],
                intake_or_rumination=raw["intake_or_rumination"],
                ambient_temp_c=raw["ambient_temp_c"],
                humidity_pct=raw["humidity_pct"],
                air_quality_ppm=raw.get("air_quality_ppm"),
                is_anomaly=1 if scoring["is_anomaly"] else 0,
                anomaly_score=scoring["anomaly_score"],
                risk_score=scoring["risk_score"],
                scenario_label=scenario,
            )
            db.add(reading)
            db.flush()
            total_readings += 1

            # Generate an alert on the latest reading of each scripted fault so the demo
            # starts with 3 crisp active alerts (one per affected unit) and 2 red chart dots.
            if fault_spec and idx == readings_per_unit - 1:
                alert = process_reading_and_alerts(
                    db=db,
                    animal=animal,
                    reading=reading,
                    scoring=scoring,
                    respect_cooldown=False,
                )
                if alert:
                    total_alerts += 1

        sync_animal_status(db, animal)

    db.commit()
    return {
        "skipped": False,
        "animals": len(DEMO_HERD),
        "readings": total_readings,
        "alerts": total_alerts,
    }


if __name__ == "__main__":
    session = SessionLocal()
    try:
        result = seed_database(session, reset=True)
        print(f"Seeded HerdSense AI database: {result}")
    finally:
        session.close()
