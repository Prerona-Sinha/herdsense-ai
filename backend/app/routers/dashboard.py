"""Aggregated overview KPIs, species breakdown, and anomaly trend analytics."""

from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Alert, Animal, SensorReading, utc_now
from app.schemas import DashboardSummary, SpeciesSummary, TrendPoint
from app.services.alert_service import serialize_alert
from app.services.anomaly_service import detector_service
from app.species_config import HEALTH_DISCLAIMER, SPECIES_PROFILES, SUPPORTED_SPECIES

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    animals = db.query(Animal).all()
    total_units = len(animals)
    total_headcount = sum(a.flock_size for a in animals)
    healthy_count = sum(1 for a in animals if a.status == "healthy")
    watch_count = sum(1 for a in animals if a.status == "watch")
    critical_count = sum(1 for a in animals if a.status == "critical")

    open_alerts = (
        db.query(Alert)
        .options(joinedload(Alert.animal))
        .filter(Alert.status.in_(["active", "acknowledged"]))
        .order_by(desc(Alert.created_at), desc(Alert.id))
        .all()
    )
    active_alerts = len(open_alerts)
    critical_alerts = sum(1 for a in open_alerts if a.severity == "critical")

    since_24h = utc_now() - timedelta(hours=24)
    recent_readings = (
        db.query(SensorReading)
        .filter(SensorReading.timestamp >= since_24h)
        .order_by(SensorReading.timestamp)
        .all()
    )
    total_readings_24h = len(recent_readings)
    total_anomalies = sum(1 for r in recent_readings if r.is_anomaly)
    anomaly_rate_pct = round((total_anomalies / total_readings_24h * 100.0), 1) if total_readings_24h else 0.0

    # Latest risk score per animal
    latest_risk_by_animal = {}
    for r in recent_readings:
        latest_risk_by_animal[r.animal_id] = r.risk_score

    species_breakdown = []
    for sp in SUPPORTED_SPECIES:
        profile = SPECIES_PROFILES[sp]
        group = [a for a in animals if a.species == sp]
        risks = [latest_risk_by_animal[a.id] for a in group if a.id in latest_risk_by_animal]
        avg_risk = round(sum(risks) / len(risks), 1) if risks else 0.0
        species_breakdown.append(
            SpeciesSummary(
                species=sp,
                display_name=profile["display_name"],
                tracking_mode=profile["tracking_mode"],
                unit_count=len(group),
                total_headcount=sum(a.flock_size for a in group),
                healthy=sum(1 for a in group if a.status == "healthy"),
                watch=sum(1 for a in group if a.status == "watch"),
                critical=sum(1 for a in group if a.status == "critical"),
                avg_risk_score=avg_risk,
            )
        )

    # Group readings into 2-hour buckets across the last 24h for clean Recharts trend lines
    buckets = defaultdict(list)
    for r in recent_readings:
        bucket_hour = (r.timestamp.hour // 2) * 2
        label = r.timestamp.replace(hour=bucket_hour, minute=0, second=0, microsecond=0).strftime("%m/%d %H:00")
        buckets[label].append(r)

    anomaly_trend = []
    for label in sorted(buckets.keys())[-12:]:
        rows = buckets[label]
        anomaly_trend.append(
            TrendPoint(
                bucket=label[-5:],
                total_readings=len(rows),
                anomalies=sum(1 for r in rows if r.is_anomaly),
                avg_risk_score=round(sum(r.risk_score for r in rows) / len(rows), 1),
            )
        )

    return DashboardSummary(
        total_units=total_units,
        total_headcount=total_headcount,
        healthy_count=healthy_count,
        watch_count=watch_count,
        critical_count=critical_count,
        active_alerts=active_alerts,
        critical_alerts=critical_alerts,
        total_readings_24h=total_readings_24h,
        anomaly_rate_pct=anomaly_rate_pct,
        disclaimer=HEALTH_DISCLAIMER,
        species_breakdown=species_breakdown,
        anomaly_trend=anomaly_trend,
        recent_alerts=[serialize_alert(a) for a in open_alerts[:6]],
        models_ready=detector_service.loaded_count,
    )
