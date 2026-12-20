"""ML anomaly detection & explainability service backed by per-species Isolation Forests."""

from typing import Any, Dict, List, Tuple

import joblib
import numpy as np

from app.config import CRITICAL_RISK_THRESHOLD, WATCH_RISK_THRESHOLD
from app.species_config import SPECIES_PROFILES, SUPPORTED_SPECIES
from ml.train_models import artifact_path, train_all_models


class AnomalyDetectorService:
    """Loads per-species Isolation Forest bundles and scores incoming telemetry."""

    def __init__(self) -> None:
        self._bundles: Dict[str, Dict[str, Any]] = {}

    def load_models(self, auto_train_if_missing: bool = True) -> int:
        """Load all species artifacts from disk, optionally training missing ones."""
        missing = [sp for sp in SUPPORTED_SPECIES if not artifact_path(sp).exists()]
        if missing and auto_train_if_missing:
            train_all_models(persist_metadata=True)

        loaded = 0
        for sp in SUPPORTED_SPECIES:
            path = artifact_path(sp)
            if path.exists():
                self._bundles[sp] = joblib.load(path)
                loaded += 1
        return loaded

    def is_loaded(self, species: str) -> bool:
        return species in self._bundles

    @property
    def loaded_count(self) -> int:
        return len(self._bundles)

    def _compute_factors(
        self,
        species: str,
        payload: Dict[str, Any],
    ) -> Tuple[List[Dict[str, Any]], bool]:
        """Compute per-feature z-score deviations against species healthy norms."""
        profile = SPECIES_PROFILES[species]
        factors: List[Dict[str, Any]] = []
        guardrail_critical = False

        for feat in profile["features"]:
            spec = profile["ranges"][feat]
            val = payload.get(feat)
            if val is None:
                val = spec["mean"]
            val = float(val)

            z = (val - spec["mean"]) / max(spec["std"], 1e-6)
            if val > spec["max"]:
                direction = "high"
            elif val < spec["min"]:
                direction = "low"
            else:
                direction = "normal"

            if val >= spec["critical_high"] or val <= spec["critical_low"]:
                guardrail_critical = True

            factors.append(
                {
                    "feature": feat,
                    "label": spec["label"],
                    "value": round(val, 2),
                    "unit": spec["unit"],
                    "normal_min": spec["min"],
                    "normal_max": spec["max"],
                    "z_score": round(float(z), 2),
                    "direction": direction,
                }
            )

        # Sort by largest absolute deviation from the healthy species mean
        factors.sort(key=lambda item: abs(item["z_score"]), reverse=True)
        return factors, guardrail_critical

    def score_reading(self, species: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        """Run Isolation Forest + explainability z-scores + physiological safety guardrails.

        Returns:
            dict containing:
              - is_anomaly (bool)
              - anomaly_score (float, raw sklearn decision_function)
              - risk_score (float, 0..100 normalized score)
              - top_factors (list of FactorExplanation dicts)
              - severity ("none" | "watch" | "critical")
        """
        if species not in SPECIES_PROFILES:
            raise ValueError(f"Unsupported species: {species}")

        if species not in self._bundles:
            self.load_models(auto_train_if_missing=True)

        bundle = self._bundles[species]
        profile = SPECIES_PROFILES[species]
        features = bundle["features"]

        vec = []
        for feat in features:
            val = payload.get(feat)
            if val is None:
                val = profile["ranges"][feat]["mean"]
            vec.append(float(val))

        X = np.array([vec], dtype=np.float64)
        X_scaled = bundle["scaler"].transform(X)

        raw_pred = int(bundle["model"].predict(X_scaled)[0])  # -1 = anomaly, 1 = normal
        raw_score = float(bundle["model"].decision_function(X_scaled)[0])

        factors, guardrail_critical = self._compute_factors(species, payload)
        max_abs_z = max((abs(f["z_score"]) for f in factors), default=0.0)

        # Smoothly map decision_function into 0..100 risk score
        # Healthy center sits around 15-30; boundary (raw_score=0) sits around ~58
        p01 = bundle["score_calibration"]["p01"]
        p99 = bundle["score_calibration"]["p99"]
        span = max(p99 - p01, 0.08)
        # Higher normalized score = more anomalous
        scaled_anomaly = (p99 - raw_score) / span
        risk_from_ml = float(np.clip(scaled_anomaly * 68.0, 4.0, 95.0))
        risk_from_z = float(np.clip((max_abs_z / 5.5) * 96.0, 0.0, 99.0))

        risk_score = round(float(np.clip(0.55 * risk_from_ml + 0.45 * risk_from_z, 2.0, 99.5)), 1)
        if guardrail_critical:
            risk_score = max(risk_score, 84.0)

        # Require either ML anomaly + meaningful deviation OR hard physiological guardrail
        is_anomaly = bool((raw_pred == -1 and max_abs_z >= 2.2) or guardrail_critical or risk_score >= WATCH_RISK_THRESHOLD)

        if not is_anomaly:
            severity = "none"
        elif guardrail_critical or risk_score >= CRITICAL_RISK_THRESHOLD:
            severity = "critical"
        else:
            severity = "watch"

        return {
            "is_anomaly": is_anomaly,
            "anomaly_score": round(raw_score, 4),
            "risk_score": risk_score,
            "top_factors": factors[:4],
            "severity": severity,
        }


# Singleton service shared across FastAPI routers
detector_service = AnomalyDetectorService()
