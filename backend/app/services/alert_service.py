"""Alert generation, cooldown deduplication, and animal status synchronization."""

import json
from datetime import timedelta
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.config import ALERT_COOLDOWN_SECONDS
from app.models import Alert, Animal, SensorReading, utc_now
from app.species_config import RECOMMENDED_ACTIONS


def _infer_issue_key(scenario_label: str, top_factors: List[Dict[str, Any]], species: str) -> str:
    """Map an anomaly to a readable scenario/issue key for recommendations."""
    if scenario_label in RECOMMENDED_ACTIONS:
        return scenario_label

    if not top_factors:
        return "general"

    top_feats = {f["feature"]: f for f in top_factors[:3]}
    if species == "poultry" and "air_quality_ppm" in top_feats and top_feats["air_quality_ppm"]["direction"] == "high":
        return "coop_gas"
    if "ambient_temp_c" in top_feats and top_feats["ambient_temp_c"]["direction"] == "high":
        return "heat_stress"
    if "body_temp_c" in top_feats and top_feats["body_temp_c"]["direction"] == "high":
        return "fever"
    if "activity_index" in top_feats and top_feats["activity_index"]["direction"] == "low":
        return "low_activity"
    return "general"


def _build_alert_copy(
    animal: Animal,
    severity: str,
    issue_key: str,
    top_factors: List[Dict[str, Any]],
    risk_score: float,
) -> tuple[str, str, str]:
    """Generate farmer-friendly title, explanation message, and recommended check."""
    issue_titles = {
        "fever": "Elevated Temperature / Possible Fever",
        "heat_stress": "Thermal / Heat Stress Indicator",
        "low_activity": "Reduced Activity & Intake Alert",
        "coop_gas": "Poor Coop Air Quality (Ammonia Spike)",
        "general": "Abnormal Telemetry Pattern Detected",
    }
    label_prefix = "Critical" if severity == "critical" else "Watch"
    title = f"{label_prefix}: {issue_titles.get(issue_key, issue_titles['general'])}"

    abnormal = [f for f in top_factors if f["direction"] != "normal"][:3]
    if not abnormal:
        abnormal = top_factors[:2]

    details = []
    for f in abnormal:
        if f["direction"] == "high":
            diff = f["value"] - f["normal_max"]
            details.append(f"{f['label']} {f['value']}{f['unit']} (+{diff:.1f} above normal max {f['normal_max']}{f['unit']})")
        elif f["direction"] == "low":
            diff = f["normal_min"] - f["value"]
            details.append(f"{f['label']} {f['value']}{f['unit']} (-{diff:.1f} below normal min {f['normal_min']}{f['unit']})")
        else:
            details.append(f"{f['label']} {f['value']}{f['unit']} (z={f['z_score']})")

    message = (
        f"{animal.name} ({animal.tag_id}, {animal.barn_zone}) scored {risk_score:.0f}/100 risk. "
        f"Key deviations: {'; '.join(details)}."
    )
    action = RECOMMENDED_ACTIONS.get(issue_key, RECOMMENDED_ACTIONS["general"])
    return title, message, action


def sync_animal_status(db: Session, animal: Animal) -> str:
    """Set animal health status based on its highest-severity unresolved alert."""
    active_alerts = (
        db.query(Alert)
        .filter(Alert.animal_id == animal.id, Alert.status.in_(["active", "acknowledged"]))
        .all()
    )
    if any(a.severity == "critical" for a in active_alerts):
        animal.status = "critical"
    elif active_alerts:
        animal.status = "watch"
    else:
        animal.status = "healthy"
    return animal.status


def process_reading_and_alerts(
    db: Session,
    animal: Animal,
    reading: SensorReading,
    scoring: Dict[str, Any],
    respect_cooldown: bool = True,
) -> Optional[Alert]:
    """Create an alert if reading is anomalous and not suppressed by cooldown."""
    severity = scoring["severity"]
    created_alert: Optional[Alert] = None

    if severity in ("watch", "critical"):
        top_factors = scoring["top_factors"]
        issue_key = _infer_issue_key(reading.scenario_label, top_factors, animal.species)
        title, message, action = _build_alert_copy(
            animal=animal,
            severity=severity,
            issue_key=issue_key,
            top_factors=top_factors,
            risk_score=scoring["risk_score"],
        )

        duplicate_recent = None
        if respect_cooldown and ALERT_COOLDOWN_SECONDS > 0:
            cutoff = reading.timestamp - timedelta(seconds=ALERT_COOLDOWN_SECONDS)
            duplicate_recent = (
                db.query(Alert)
                .filter(
                    Alert.animal_id == animal.id,
                    Alert.status == "active",
                    Alert.severity == severity,
                    Alert.created_at >= cutoff,
                )
                .first()
            )

        if not duplicate_recent:
            created_alert = Alert(
                animal_id=animal.id,
                reading_id=reading.id,
                severity=severity,
                title=title,
                message=message,
                top_factors_json=json.dumps(top_factors),
                recommended_action=action,
                status="active",
                created_at=reading.timestamp or utc_now(),
            )
            db.add(created_alert)
            db.flush()

        # Immediately reflect severe live reading even if deduplicated
        if severity == "critical":
            animal.status = "critical"
        elif animal.status == "healthy":
            animal.status = "watch"
    else:
        # Keep status aligned with open alerts when normal readings arrive
        sync_animal_status(db, animal)

    return created_alert


def serialize_alert(alert: Alert) -> Dict[str, Any]:
    """Convert SQLAlchemy Alert ORM model into API response dict."""
    try:
        factors = json.loads(alert.top_factors_json or "[]")
    except json.JSONDecodeError:
        factors = []

    animal = alert.animal
    return {
        "id": alert.id,
        "animal_id": alert.animal_id,
        "animal_tag": animal.tag_id if animal else None,
        "animal_name": animal.name if animal else None,
        "species": animal.species if animal else None,
        "barn_zone": animal.barn_zone if animal else None,
        "reading_id": alert.reading_id,
        "severity": alert.severity,
        "title": alert.title,
        "message": alert.message,
        "top_factors": factors,
        "recommended_action": alert.recommended_action,
        "status": alert.status,
        "created_at": alert.created_at,
        "resolved_at": alert.resolved_at,
    }
