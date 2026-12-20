"""Pydantic request and response schemas for HerdSense AI."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

SpeciesType = Literal["cattle", "goat", "sheep", "poultry"]
StatusType = Literal["healthy", "watch", "critical"]
AlertStatusType = Literal["active", "acknowledged", "resolved"]
AlertSeverityType = Literal["watch", "critical"]
ScenarioType = Literal["normal", "fever", "heat_stress", "low_activity", "coop_gas"]


# --- Animal Schemas ---

class AnimalBase(BaseModel):
    tag_id: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    species: SpeciesType
    barn_zone: str = Field(default="Zone A", min_length=1, max_length=80)
    flock_size: Optional[int] = Field(default=None, ge=1, le=50000)
    age_months: Optional[float] = Field(default=None, ge=0.1, le=300)
    weight_kg: Optional[float] = Field(default=None, ge=0.1, le=2500)


class AnimalCreate(AnimalBase):
    pass


class AnimalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    barn_zone: Optional[str] = Field(default=None, min_length=1, max_length=80)
    flock_size: Optional[int] = Field(default=None, ge=1, le=50000)
    age_months: Optional[float] = Field(default=None, ge=0.1, le=300)
    weight_kg: Optional[float] = Field(default=None, ge=0.1, le=2500)
    status: Optional[StatusType] = None


class ReadingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    animal_id: int
    timestamp: datetime
    body_temp_c: float
    heart_rate_bpm: float
    activity_index: float
    intake_or_rumination: float
    ambient_temp_c: float
    humidity_pct: float
    air_quality_ppm: Optional[float] = None
    is_anomaly: bool
    anomaly_score: float
    risk_score: float
    scenario_label: str


class AnimalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tag_id: str
    name: str
    species: SpeciesType
    tracking_mode: str
    barn_zone: str
    flock_size: int
    age_months: float
    weight_kg: float
    status: StatusType
    created_at: datetime
    latest_reading: Optional[ReadingResponse] = None
    active_alert_count: int = 0


# --- Reading Ingestion Schemas ---

class ReadingCreate(BaseModel):
    animal_id: Optional[int] = None
    tag_id: Optional[str] = None
    timestamp: Optional[datetime] = None
    body_temp_c: float = Field(..., ge=20.0, le=50.0)
    heart_rate_bpm: float = Field(..., ge=10.0, le=500.0)
    activity_index: float = Field(..., ge=0.0, le=100.0)
    intake_or_rumination: float = Field(..., ge=0.0, le=100.0)
    ambient_temp_c: float = Field(..., ge=-20.0, le=60.0)
    humidity_pct: float = Field(..., ge=0.0, le=100.0)
    air_quality_ppm: Optional[float] = Field(default=None, ge=0.0, le=300.0)
    scenario_label: str = Field(default="normal", max_length=48)


class ReadingBatchCreate(BaseModel):
    readings: List[ReadingCreate] = Field(..., min_length=1, max_length=200)


class FactorExplanation(BaseModel):
    feature: str
    label: str
    value: float
    unit: str
    normal_min: float
    normal_max: float
    z_score: float
    direction: str  # high | low | normal


class ReadingIngestResult(BaseModel):
    reading: ReadingResponse
    animal_status: StatusType
    top_factors: List[FactorExplanation]
    alert_created: bool
    alert_id: Optional[int] = None


class AnimalDetailResponse(AnimalResponse):
    species_ranges: Dict[str, Any]
    secondary_metric_label: str
    secondary_metric_unit: str
    uses_air_quality: bool
    recent_readings: List[ReadingResponse]
    alerts: List["AlertResponse"]
    latest_factors: List[FactorExplanation]


# --- Alert Schemas ---

class AlertResponse(BaseModel):
    id: int
    animal_id: int
    animal_tag: Optional[str] = None
    animal_name: Optional[str] = None
    species: Optional[str] = None
    barn_zone: Optional[str] = None
    reading_id: Optional[int] = None
    severity: AlertSeverityType
    title: str
    message: str
    top_factors: List[FactorExplanation] = Field(default_factory=list)
    recommended_action: str
    status: AlertStatusType
    created_at: datetime
    resolved_at: Optional[datetime] = None


class AlertStatusUpdate(BaseModel):
    status: AlertStatusType


# --- Model Metadata Schemas ---

class ModelMetadataResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    species: str
    display_name: Optional[str] = None
    model_version: str
    training_samples: int
    contamination: float
    validation_precision: float
    validation_recall: float
    validation_f1: float
    trained_at: datetime
    artifact_loaded: bool = False


# --- Demo Control Schemas ---

class DemoInjectRequest(BaseModel):
    scenario: Literal["fever", "heat_stress", "low_activity", "coop_gas", "normal"]
    animal_id: Optional[int] = None
    species: Optional[SpeciesType] = None


class DemoInjectResponse(BaseModel):
    message: str
    scenario: str
    animal_id: int
    animal_tag: str
    animal_name: str
    species: str
    risk_score: float
    is_anomaly: bool
    alert_created: bool
    alert_id: Optional[int] = None


# --- Dashboard Schemas ---

class SpeciesSummary(BaseModel):
    species: str
    display_name: str
    tracking_mode: str
    unit_count: int
    total_headcount: int
    healthy: int
    watch: int
    critical: int
    avg_risk_score: float


class TrendPoint(BaseModel):
    bucket: str
    total_readings: int
    anomalies: int
    avg_risk_score: float


class DashboardSummary(BaseModel):
    total_units: int
    total_headcount: int
    healthy_count: int
    watch_count: int
    critical_count: int
    active_alerts: int
    critical_alerts: int
    total_readings_24h: int
    anomaly_rate_pct: float
    disclaimer: str
    species_breakdown: List[SpeciesSummary]
    anomaly_trend: List[TrendPoint]
    recent_alerts: List[AlertResponse]
    models_ready: int
