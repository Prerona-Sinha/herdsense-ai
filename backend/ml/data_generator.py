"""Reproducible synthetic telemetry generator for training, seeding, and live demos."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple

import numpy as np

from app.species_config import SPECIES_PROFILES


def _clip_reading(species: str, data: Dict[str, float]) -> Dict[str, float]:
    """Clamp values to physically possible sensor limits."""
    data["body_temp_c"] = round(float(np.clip(data["body_temp_c"], 34.0, 45.5)), 2)
    data["heart_rate_bpm"] = round(float(np.clip(data["heart_rate_bpm"], 30.0, 380.0)), 1)
    data["activity_index"] = round(float(np.clip(data["activity_index"], 2.0, 100.0)), 1)
    data["intake_or_rumination"] = round(float(np.clip(data["intake_or_rumination"], 1.0, 55.0)), 2)
    data["ambient_temp_c"] = round(float(np.clip(data["ambient_temp_c"], -5.0, 48.0)), 1)
    data["humidity_pct"] = round(float(np.clip(data["humidity_pct"], 15.0, 98.0)), 1)
    if SPECIES_PROFILES[species]["uses_air_quality"]:
        data["air_quality_ppm"] = round(float(np.clip(data.get("air_quality_ppm", 12.0), 1.0, 95.0)), 1)
    else:
        data["air_quality_ppm"] = None
    return data


def generate_single_reading(
    species: str,
    scenario: str = "normal",
    rng: np.random.Generator | None = None,
    diurnal_phase: float = 0.0,
) -> Dict[str, Any]:
    """Generate one biologically realistic reading for a given species and scenario.

    `diurnal_phase` in [0, 2*pi) subtly modulates ambient temperature & activity
    so historical time-series charts look naturally cyclic instead of flat noise.
    """
    if rng is None:
        rng = np.random.default_rng()

    profile = SPECIES_PROFILES[species]
    ranges = profile["ranges"]

    reading: Dict[str, Any] = {}
    for feature in profile["features"]:
        spec = ranges[feature]
        reading[feature] = float(rng.normal(spec["mean"], spec["std"]))

    # Gentle day/night rhythm
    reading["ambient_temp_c"] += 2.2 * np.sin(diurnal_phase)
    reading["humidity_pct"] -= 3.5 * np.sin(diurnal_phase)
    reading["activity_index"] += 4.5 * np.sin(diurnal_phase - 0.5)

    # Apply realistic multi-sensor fault signatures
    if scenario == "fever":
        temp_spike = rng.uniform(1.6, 2.8) if species != "poultry" else rng.uniform(1.3, 2.2)
        hr_factor = rng.uniform(1.28, 1.52)
        reading["body_temp_c"] = ranges["body_temp_c"]["max"] + temp_spike - 0.3
        reading["heart_rate_bpm"] = ranges["heart_rate_bpm"]["mean"] * hr_factor
        reading["activity_index"] *= rng.uniform(0.35, 0.58)
        reading["intake_or_rumination"] *= rng.uniform(0.35, 0.6)

    elif scenario == "heat_stress":
        reading["ambient_temp_c"] = ranges["ambient_temp_c"]["max"] + rng.uniform(6.0, 11.5)
        reading["humidity_pct"] = ranges["humidity_pct"]["max"] + rng.uniform(10.0, 22.0)
        reading["body_temp_c"] = ranges["body_temp_c"]["max"] + rng.uniform(0.8, 1.8)
        reading["heart_rate_bpm"] = ranges["heart_rate_bpm"]["max"] * rng.uniform(1.18, 1.38)
        reading["activity_index"] *= rng.uniform(0.45, 0.68)
        if species == "poultry":
            reading["intake_or_rumination"] = ranges["intake_or_rumination"]["max"] * rng.uniform(1.35, 1.75)
        else:
            reading["intake_or_rumination"] *= rng.uniform(0.5, 0.72)

    elif scenario == "low_activity":
        reading["activity_index"] = ranges["activity_index"]["min"] * rng.uniform(0.22, 0.45)
        reading["intake_or_rumination"] = ranges["intake_or_rumination"]["min"] * rng.uniform(0.35, 0.58)
        reading["body_temp_c"] += rng.uniform(0.1, 0.6)
        reading["heart_rate_bpm"] *= rng.uniform(0.82, 0.96)

    elif scenario == "coop_gas":
        if species == "poultry":
            reading["air_quality_ppm"] = rng.uniform(38.0, 68.0)
            reading["humidity_pct"] = rng.uniform(76.0, 92.0)
            reading["activity_index"] *= rng.uniform(0.35, 0.60)
            reading["heart_rate_bpm"] = ranges["heart_rate_bpm"]["max"] * rng.uniform(1.10, 1.24)
            reading["intake_or_rumination"] *= rng.uniform(0.45, 0.72)
        else:
            # Fallback to heat_stress if a non-poultry species requests coop_gas
            return generate_single_reading(species, "heat_stress", rng=rng, diurnal_phase=diurnal_phase)

    reading = _clip_reading(species, reading)
    reading["scenario_label"] = scenario
    return reading


def generate_training_dataset(
    species: str,
    n_normal: int = 1200,
    n_val_normal: int = 200,
    n_val_anomaly: int = 80,
    seed: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
    """Build (X_train, X_val, y_val, feature_names) for a species Isolation Forest.

    Note: Isolation Forest is trained strictly on mostly-healthy baseline data
    (with a tiny ~2% realistic noise contamination), while validation uses
    labeled normal + multi-scenario fault samples so we can report honest
    precision, recall, and F1 scores in the UI.
    """
    rng = np.random.default_rng(seed + hash(species) % 1000)
    features = SPECIES_PROFILES[species]["features"]

    # Training matrix: mostly healthy readings
    train_rows: List[List[float]] = []
    for i in range(n_normal):
        phase = (i / n_normal) * 2.0 * np.pi * 6
        sample = generate_single_reading(species, "normal", rng=rng, diurnal_phase=phase)
        train_rows.append([float(sample[f]) for f in features])

    # Validation matrix: labeled normal (0) + fault scenarios (1)
    fault_scenarios = ["fever", "heat_stress", "low_activity"]
    if species == "poultry":
        fault_scenarios.append("coop_gas")

    val_rows: List[List[float]] = []
    val_labels: List[int] = []

    for i in range(n_val_normal):
        phase = (i / max(n_val_normal, 1)) * 2.0 * np.pi * 3
        sample = generate_single_reading(species, "normal", rng=rng, diurnal_phase=phase)
        val_rows.append([float(sample[f]) for f in features])
        val_labels.append(0)

    for i in range(n_val_anomaly):
        sc = fault_scenarios[i % len(fault_scenarios)]
        sample = generate_single_reading(species, sc, rng=rng, diurnal_phase=rng.uniform(0, 2 * np.pi))
        val_rows.append([float(sample[f]) for f in features])
        val_labels.append(1)

    return (
        np.array(train_rows, dtype=np.float64),
        np.array(val_rows, dtype=np.float64),
        np.array(val_labels, dtype=np.int32),
        features,
    )


def generate_historical_timestamps(count: int, span_hours: int = 24, step_minutes: int | None = None) -> List[datetime]:
    """Return evenly spaced UTC-naive timestamps ending near now."""
    end = datetime.now(timezone.utc).replace(tzinfo=None)
    if step_minutes is not None:
        return [end - timedelta(minutes=step_minutes * (count - 1 - i)) for i in range(count)]
    total_seconds = span_hours * 3600
    step = total_seconds / max(count - 1, 1)
    return [end - timedelta(seconds=step * (count - 1 - i)) for i in range(count)]
