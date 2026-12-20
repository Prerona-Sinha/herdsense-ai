"""SQLAlchemy ORM models for HerdSense AI."""

from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from .database import Base


def utc_now() -> datetime:
    """Return timezone-naive UTC datetime for consistent SQLite storage."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Animal(Base):
    """Represents either an individual animal (cattle/goat/sheep) or a poultry flock/coop."""

    __tablename__ = "animals"

    id = Column(Integer, primary_key=True, index=True)
    tag_id = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    species = Column(String(32), index=True, nullable=False)  # cattle | goat | sheep | poultry
    tracking_mode = Column(String(32), nullable=False, default="individual")  # individual | flock
    barn_zone = Column(String(80), nullable=False, default="Zone A")
    flock_size = Column(Integer, nullable=False, default=1)
    age_months = Column(Float, nullable=False, default=12.0)
    weight_kg = Column(Float, nullable=False, default=50.0)
    status = Column(String(24), index=True, nullable=False, default="healthy")  # healthy | watch | critical
    created_at = Column(DateTime, nullable=False, default=utc_now)

    readings = relationship(
        "SensorReading",
        back_populates="animal",
        cascade="all, delete-orphan",
    )
    alerts = relationship(
        "Alert",
        back_populates="animal",
        cascade="all, delete-orphan",
    )


class SensorReading(Base):
    """Time-series physiological & environmental telemetry reading."""

    __tablename__ = "sensor_readings"

    id = Column(Integer, primary_key=True, index=True)
    animal_id = Column(Integer, ForeignKey("animals.id", ondelete="CASCADE"), index=True, nullable=False)
    timestamp = Column(DateTime, index=True, nullable=False, default=utc_now)

    body_temp_c = Column(Float, nullable=False)
    heart_rate_bpm = Column(Float, nullable=False)
    activity_index = Column(Float, nullable=False)
    intake_or_rumination = Column(Float, nullable=False)
    ambient_temp_c = Column(Float, nullable=False)
    humidity_pct = Column(Float, nullable=False)
    air_quality_ppm = Column(Float, nullable=True)  # Used for poultry coops (NH3/gas proxy)

    is_anomaly = Column(Integer, nullable=False, default=0)  # 0 or 1
    anomaly_score = Column(Float, nullable=False, default=0.0)  # Raw IsolationForest decision_function
    risk_score = Column(Float, nullable=False, default=0.0)  # Normalized 0..100 score
    scenario_label = Column(String(48), nullable=False, default="normal")

    animal = relationship("Animal", back_populates="readings")
    alerts = relationship("Alert", back_populates="reading")


class Alert(Base):
    """Explainable health surveillance alert generated from anomalous telemetry."""

    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    animal_id = Column(Integer, ForeignKey("animals.id", ondelete="CASCADE"), index=True, nullable=False)
    reading_id = Column(Integer, ForeignKey("sensor_readings.id", ondelete="SET NULL"), nullable=True)

    severity = Column(String(24), index=True, nullable=False)  # watch | critical
    title = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)
    top_factors_json = Column(Text, nullable=False, default="[]")
    recommended_action = Column(Text, nullable=False)
    status = Column(String(24), index=True, nullable=False, default="active")  # active | acknowledged | resolved
    created_at = Column(DateTime, index=True, nullable=False, default=utc_now)
    resolved_at = Column(DateTime, nullable=True)

    animal = relationship("Animal", back_populates="alerts")
    reading = relationship("SensorReading", back_populates="alerts")


class ModelMetadata(Base):
    """Stores metadata and validation metrics for each species' Isolation Forest model."""

    __tablename__ = "model_metadata"

    id = Column(Integer, primary_key=True, index=True)
    species = Column(String(32), unique=True, index=True, nullable=False)
    model_version = Column(String(32), nullable=False, default="1.0.0")
    training_samples = Column(Integer, nullable=False, default=0)
    contamination = Column(Float, nullable=False, default=0.05)
    validation_precision = Column(Float, nullable=False, default=0.0)
    validation_recall = Column(Float, nullable=False, default=0.0)
    validation_f1 = Column(Float, nullable=False, default=0.0)
    trained_at = Column(DateTime, nullable=False, default=utc_now)
