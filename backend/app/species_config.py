"""Species-specific physiological norms, feature definitions, and recommended actions.

Keeping all species biology parameters in one module ensures the synthetic data
generator, Isolation Forest pipeline, explainability engine, and frontend UI
stay aligned across cattle, goats, sheep, and poultry.
"""

from typing import Any, Dict, List

SUPPORTED_SPECIES: List[str] = ["cattle", "goat", "sheep", "poultry"]

SPECIES_PROFILES: Dict[str, Dict[str, Any]] = {
    "cattle": {
        "display_name": "Cattle",
        "tracking_mode": "individual",
        "unit_label": "Head",
        "secondary_metric_label": "Rumination",
        "secondary_metric_unit": "min/hr",
        "uses_air_quality": False,
        "features": [
            "body_temp_c",
            "heart_rate_bpm",
            "activity_index",
            "intake_or_rumination",
            "ambient_temp_c",
            "humidity_pct",
        ],
        "ranges": {
            "body_temp_c": {"min": 38.0, "max": 39.2, "mean": 38.6, "std": 0.25, "critical_high": 40.3, "critical_low": 37.0, "label": "Body Temperature", "unit": "°C"},
            "heart_rate_bpm": {"min": 48.0, "max": 84.0, "mean": 66.0, "std": 7.5, "critical_high": 105.0, "critical_low": 38.0, "label": "Heart Rate", "unit": "bpm"},
            "activity_index": {"min": 45.0, "max": 80.0, "mean": 63.0, "std": 7.5, "critical_high": 98.0, "critical_low": 22.0, "label": "Activity Index", "unit": "idx"},
            "intake_or_rumination": {"min": 20.0, "max": 35.0, "mean": 28.0, "std": 3.0, "critical_high": 48.0, "critical_low": 11.0, "label": "Rumination", "unit": "min/hr"},
            "ambient_temp_c": {"min": 10.0, "max": 26.0, "mean": 19.0, "std": 3.5, "critical_high": 34.0, "critical_low": 0.0, "label": "Ambient Temp", "unit": "°C"},
            "humidity_pct": {"min": 40.0, "max": 70.0, "mean": 55.0, "std": 6.5, "critical_high": 88.0, "critical_low": 20.0, "label": "Humidity", "unit": "%"},
        },
        "default_flock_size": 1,
        "default_age_months": 36.0,
        "default_weight_kg": 540.0,
    },
    "goat": {
        "display_name": "Goats",
        "tracking_mode": "individual",
        "unit_label": "Head",
        "secondary_metric_label": "Rumination",
        "secondary_metric_unit": "min/hr",
        "uses_air_quality": False,
        "features": [
            "body_temp_c",
            "heart_rate_bpm",
            "activity_index",
            "intake_or_rumination",
            "ambient_temp_c",
            "humidity_pct",
        ],
        "ranges": {
            "body_temp_c": {"min": 38.5, "max": 40.0, "mean": 39.2, "std": 0.3, "critical_high": 41.0, "critical_low": 37.4, "label": "Body Temperature", "unit": "°C"},
            "heart_rate_bpm": {"min": 70.0, "max": 95.0, "mean": 82.0, "std": 5.5, "critical_high": 122.0, "critical_low": 55.0, "label": "Heart Rate", "unit": "bpm"},
            "activity_index": {"min": 50.0, "max": 85.0, "mean": 68.0, "std": 7.5, "critical_high": 99.0, "critical_low": 24.0, "label": "Activity Index", "unit": "idx"},
            "intake_or_rumination": {"min": 18.0, "max": 32.0, "mean": 25.0, "std": 2.8, "critical_high": 45.0, "critical_low": 10.0, "label": "Rumination", "unit": "min/hr"},
            "ambient_temp_c": {"min": 12.0, "max": 28.0, "mean": 20.5, "std": 3.5, "critical_high": 36.0, "critical_low": 2.0, "label": "Ambient Temp", "unit": "°C"},
            "humidity_pct": {"min": 40.0, "max": 68.0, "mean": 54.0, "std": 6.0, "critical_high": 88.0, "critical_low": 20.0, "label": "Humidity", "unit": "%"},
        },
        "default_flock_size": 1,
        "default_age_months": 20.0,
        "default_weight_kg": 46.0,
    },
    "sheep": {
        "display_name": "Sheep",
        "tracking_mode": "individual",
        "unit_label": "Head",
        "secondary_metric_label": "Rumination",
        "secondary_metric_unit": "min/hr",
        "uses_air_quality": False,
        "features": [
            "body_temp_c",
            "heart_rate_bpm",
            "activity_index",
            "intake_or_rumination",
            "ambient_temp_c",
            "humidity_pct",
        ],
        "ranges": {
            "body_temp_c": {"min": 38.3, "max": 39.9, "mean": 39.1, "std": 0.3, "critical_high": 40.9, "critical_low": 37.3, "label": "Body Temperature", "unit": "°C"},
            "heart_rate_bpm": {"min": 70.0, "max": 90.0, "mean": 80.0, "std": 4.8, "critical_high": 116.0, "critical_low": 55.0, "label": "Heart Rate", "unit": "bpm"},
            "activity_index": {"min": 45.0, "max": 78.0, "mean": 62.0, "std": 6.8, "critical_high": 98.0, "critical_low": 20.0, "label": "Activity Index", "unit": "idx"},
            "intake_or_rumination": {"min": 18.0, "max": 30.0, "mean": 24.0, "std": 2.6, "critical_high": 42.0, "critical_low": 9.0, "label": "Rumination", "unit": "min/hr"},
            "ambient_temp_c": {"min": 10.0, "max": 25.0, "mean": 18.0, "std": 3.2, "critical_high": 33.0, "critical_low": 0.0, "label": "Ambient Temp", "unit": "°C"},
            "humidity_pct": {"min": 40.0, "max": 65.0, "mean": 52.0, "std": 5.5, "critical_high": 86.0, "critical_low": 20.0, "label": "Humidity", "unit": "%"},
        },
        "default_flock_size": 1,
        "default_age_months": 24.0,
        "default_weight_kg": 62.0,
    },
    "poultry": {
        "display_name": "Poultry",
        "tracking_mode": "flock",
        "unit_label": "Birds",
        "secondary_metric_label": "Water Intake",
        "secondary_metric_unit": "mL/bird/hr",
        "uses_air_quality": True,
        "features": [
            "body_temp_c",
            "heart_rate_bpm",
            "activity_index",
            "intake_or_rumination",
            "ambient_temp_c",
            "humidity_pct",
            "air_quality_ppm",
        ],
        "ranges": {
            "body_temp_c": {"min": 40.6, "max": 41.7, "mean": 41.15, "std": 0.24, "critical_high": 42.6, "critical_low": 39.8, "label": "Sentinel Temp", "unit": "°C"},
            "heart_rate_bpm": {"min": 250.0, "max": 300.0, "mean": 275.0, "std": 11.0, "critical_high": 335.0, "critical_low": 215.0, "label": "Sentinel Heart Rate", "unit": "bpm"},
            "activity_index": {"min": 55.0, "max": 88.0, "mean": 72.0, "std": 7.0, "critical_high": 99.0, "critical_low": 32.0, "label": "Flock Activity", "unit": "idx"},
            "intake_or_rumination": {"min": 8.0, "max": 16.0, "mean": 12.0, "std": 1.6, "critical_high": 24.0, "critical_low": 4.5, "label": "Water Intake", "unit": "mL/bird/hr"},
            "ambient_temp_c": {"min": 18.0, "max": 28.0, "mean": 23.0, "std": 2.2, "critical_high": 34.0, "critical_low": 12.0, "label": "Coop Temp", "unit": "°C"},
            "humidity_pct": {"min": 45.0, "max": 65.0, "mean": 55.0, "std": 4.8, "critical_high": 82.0, "critical_low": 28.0, "label": "Coop Humidity", "unit": "%"},
            "air_quality_ppm": {"min": 5.0, "max": 20.0, "mean": 12.0, "std": 3.2, "critical_high": 35.0, "critical_low": 0.0, "label": "NH₃ / Gas Proxy", "unit": "ppm"},
        },
        "default_flock_size": 250,
        "default_age_months": 3.5,
        "default_weight_kg": 2.2,
    },
}

RECOMMENDED_ACTIONS: Dict[str, str] = {
    "fever": (
        "Isolate the unit for closer observation, verify rectal temperature manually, "
        "ensure fresh water access, and contact a licensed veterinarian for evaluation."
    ),
    "heat_stress": (
        "Move to shade or improve barn ventilation/misting immediately, provide cool drinking "
        "water, reduce crowding, and monitor respiration rate."
    ),
    "low_activity": (
        "Inspect hooves/limbs for lameness, check feed trough access and rumination/intake, "
        "and consult a veterinarian if lethargy persists."
    ),
    "coop_gas": (
        "Increase poultry coop exhaust ventilation immediately, inspect litter moisture and "
        "drinker leaks, and check flock breathing/clustering behavior."
    ),
    "general": (
        "Review recent telemetry trends, perform a visual barn check on the flagged unit, "
        "and consult a veterinarian if abnormal values continue."
    ),
}

HEALTH_DISCLAIMER = (
    "HerdSense AI provides early-warning surveillance indicators based on simulated "
    "sensor patterns and is not a veterinary medical diagnosis."
)
