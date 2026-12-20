"""Standalone species sensor waveform generator for the virtual IoT simulator."""

import math
import random
from typing import Any, Dict, Optional

SPECIES_BASELINES: Dict[str, Dict[str, Any]] = {
    "cattle": {
        "uses_air_quality": False,
        "body_temp_c": (38.6, 0.25, 39.2),
        "heart_rate_bpm": (66.0, 7.0, 84.0),
        "activity_index": (63.0, 7.0, 45.0),
        "intake_or_rumination": (28.0, 3.0, 20.0),
        "ambient_temp_c": (19.0, 3.0, 26.0),
        "humidity_pct": (55.0, 6.0, 70.0),
    },
    "goat": {
        "uses_air_quality": False,
        "body_temp_c": (39.2, 0.28, 40.0),
        "heart_rate_bpm": (82.0, 5.2, 95.0),
        "activity_index": (68.0, 7.0, 50.0),
        "intake_or_rumination": (25.0, 2.5, 18.0),
        "ambient_temp_c": (20.5, 3.2, 28.0),
        "humidity_pct": (54.0, 5.8, 68.0),
    },
    "sheep": {
        "uses_air_quality": False,
        "body_temp_c": (39.1, 0.28, 39.9),
        "heart_rate_bpm": (80.0, 4.6, 90.0),
        "activity_index": (62.0, 6.5, 45.0),
        "intake_or_rumination": (24.0, 2.4, 18.0),
        "ambient_temp_c": (18.0, 3.0, 25.0),
        "humidity_pct": (52.0, 5.2, 65.0),
    },
    "poultry": {
        "uses_air_quality": True,
        "body_temp_c": (41.15, 0.22, 41.7),
        "heart_rate_bpm": (275.0, 10.0, 300.0),
        "activity_index": (72.0, 6.5, 55.0),
        "intake_or_rumination": (12.0, 1.5, 8.0),
        "ambient_temp_c": (23.0, 2.0, 28.0),
        "humidity_pct": (55.0, 4.5, 65.0),
        "air_quality_ppm": (12.0, 3.0, 20.0),
    },
}


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def build_simulated_reading(
    animal_id: int,
    tag_id: str,
    species: str,
    scenario: str = "normal",
    tick: int = 0,
    rng: Optional[random.Random] = None,
) -> Dict[str, Any]:
    """Generate one JSON telemetry payload matching FastAPI's ReadingCreate schema."""
    r = rng or random.Random()
    base = SPECIES_BASELINES[species]
    phase = tick * 0.25

    body_temp = r.gauss(base["body_temp_c"][0], base["body_temp_c"][1])
    heart_rate = r.gauss(base["heart_rate_bpm"][0], base["heart_rate_bpm"][1])
    activity = r.gauss(base["activity_index"][0], base["activity_index"][1]) + 4.0 * math.sin(phase)
    intake = r.gauss(base["intake_or_rumination"][0], base["intake_or_rumination"][1])
    ambient_temp = r.gauss(base["ambient_temp_c"][0], base["ambient_temp_c"][1]) + 2.0 * math.sin(phase)
    humidity = r.gauss(base["humidity_pct"][0], base["humidity_pct"][1]) - 3.0 * math.sin(phase)
    air_quality = (
        r.gauss(base["air_quality_ppm"][0], base["air_quality_ppm"][1])
        if base["uses_air_quality"]
        else None
    )

    if scenario == "fever":
        body_temp = base["body_temp_c"][2] + r.uniform(1.3, 2.3)
        heart_rate = base["heart_rate_bpm"][0] * r.uniform(1.30, 1.48)
        activity *= r.uniform(0.36, 0.56)
        intake *= r.uniform(0.38, 0.58)
    elif scenario == "heat_stress":
        ambient_temp = base["ambient_temp_c"][2] + r.uniform(6.5, 10.5)
        humidity = base["humidity_pct"][2] + r.uniform(10.0, 20.0)
        body_temp = base["body_temp_c"][2] + r.uniform(0.9, 1.7)
        heart_rate = base["heart_rate_bpm"][2] * r.uniform(1.18, 1.35)
        activity *= r.uniform(0.45, 0.65)
        if species == "poultry":
            intake = base["intake_or_rumination"][0] * r.uniform(1.55, 1.9)
        else:
            intake *= r.uniform(0.50, 0.70)
    elif scenario == "low_activity":
        activity = base["activity_index"][2] * r.uniform(0.24, 0.44)
        intake = base["intake_or_rumination"][2] * r.uniform(0.36, 0.55)
        body_temp += r.uniform(0.15, 0.55)
        heart_rate *= r.uniform(0.84, 0.96)
    elif scenario == "coop_gas" and species == "poultry":
        air_quality = r.uniform(40.0, 66.0)
        humidity = r.uniform(77.0, 92.0)
        activity *= r.uniform(0.36, 0.58)
        heart_rate = base["heart_rate_bpm"][2] * r.uniform(1.10, 1.24)
        intake *= r.uniform(0.48, 0.70)

    payload: Dict[str, Any] = {
        "animal_id": animal_id,
        "tag_id": tag_id,
        "body_temp_c": round(_clamp(body_temp, 34.0, 45.5), 2),
        "heart_rate_bpm": round(_clamp(heart_rate, 30.0, 380.0), 1),
        "activity_index": round(_clamp(activity, 2.0, 100.0), 1),
        "intake_or_rumination": round(_clamp(intake, 1.0, 55.0), 2),
        "ambient_temp_c": round(_clamp(ambient_temp, -5.0, 48.0), 1),
        "humidity_pct": round(_clamp(humidity, 15.0, 98.0), 1),
        "air_quality_ppm": round(_clamp(air_quality, 1.0, 95.0), 1) if air_quality is not None else None,
        "scenario_label": scenario,
    }
    return payload
