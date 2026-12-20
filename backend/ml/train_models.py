"""Train and evaluate per-species Isolation Forest models for HerdSense AI.

Run from backend/:
    python -m ml.train_models
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.metrics import f1_score, precision_score, recall_score
from sklearn.preprocessing import StandardScaler

from app.config import ML_ARTIFACTS_DIR
from app.database import Base, SessionLocal, engine
from app.models import ModelMetadata
from app.species_config import SPECIES_PROFILES, SUPPORTED_SPECIES
from ml.data_generator import generate_training_dataset

MODEL_VERSION = "1.0.0"
DEFAULT_CONTAMINATION = 0.04


def artifact_path(species: str) -> Path:
    return ML_ARTIFACTS_DIR / f"{species}_isolation_forest.joblib"


def train_species_model(
    species: str,
    contamination: float = DEFAULT_CONTAMINATION,
    random_state: int = 42,
) -> Dict[str, Any]:
    """Fit a StandardScaler + IsolationForest for one species and persist it."""
    X_train, X_val, y_val, features = generate_training_dataset(
        species=species,
        n_normal=1200,
        n_val_normal=220,
        n_val_anomaly=88,
        seed=random_state,
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_val_scaled = scaler.transform(X_val)

    model = IsolationForest(
        n_estimators=150,
        contamination=contamination,
        random_state=random_state,
        n_jobs=1,
    )
    model.fit(X_train_scaled)

    # Evaluate on held-out labeled validation set (1 = anomaly, 0 = normal)
    raw_preds = model.predict(X_val_scaled)
    y_pred = np.where(raw_preds == -1, 1, 0)
    precision = float(precision_score(y_val, y_pred, zero_division=0))
    recall = float(recall_score(y_val, y_pred, zero_division=0))
    f1 = float(f1_score(y_val, y_pred, zero_division=0))

    # Store training score percentiles so inference can normalize scores cleanly into 0..100
    train_scores = model.decision_function(X_train_scaled)
    score_p01 = float(np.percentile(train_scores, 1))
    score_p50 = float(np.percentile(train_scores, 50))
    score_p99 = float(np.percentile(train_scores, 99))

    trained_at = datetime.now(timezone.utc).replace(tzinfo=None)
    bundle = {
        "species": species,
        "model_version": MODEL_VERSION,
        "features": features,
        "scaler": scaler,
        "model": model,
        "contamination": contamination,
        "training_samples": int(X_train.shape[0]),
        "score_calibration": {
            "p01": score_p01,
            "p50": score_p50,
            "p99": score_p99,
        },
        "feature_stats": {
            feat: {
                "mean": float(SPECIES_PROFILES[species]["ranges"][feat]["mean"]),
                "std": float(SPECIES_PROFILES[species]["ranges"][feat]["std"]),
            }
            for feat in features
        },
        "metrics": {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
        },
        "trained_at": trained_at.isoformat(),
    }

    joblib.dump(bundle, artifact_path(species))

    return {
        "species": species,
        "model_version": MODEL_VERSION,
        "training_samples": int(X_train.shape[0]),
        "contamination": contamination,
        "validation_precision": round(precision, 4),
        "validation_recall": round(recall, 4),
        "validation_f1": round(f1, 4),
        "trained_at": trained_at,
    }


def train_all_models(persist_metadata: bool = True) -> List[Dict[str, Any]]:
    """Train Isolation Forest models for all four supported species."""
    results: List[Dict[str, Any]] = []
    for species in SUPPORTED_SPECIES:
        info = train_species_model(species)
        results.append(info)

    if persist_metadata:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            for info in results:
                existing = (
                    db.query(ModelMetadata)
                    .filter(ModelMetadata.species == info["species"])
                    .first()
                )
                if existing:
                    existing.model_version = info["model_version"]
                    existing.training_samples = info["training_samples"]
                    existing.contamination = info["contamination"]
                    existing.validation_precision = info["validation_precision"]
                    existing.validation_recall = info["validation_recall"]
                    existing.validation_f1 = info["validation_f1"]
                    existing.trained_at = info["trained_at"]
                else:
                    db.add(ModelMetadata(**info))
            db.commit()
        finally:
            db.close()

    return results


if __name__ == "__main__":
    print("Training per-species Isolation Forest models for HerdSense AI...")
    summary = train_all_models(persist_metadata=True)
    for row in summary:
        print(
            f"  [{row['species'].upper():7s}] samples={row['training_samples']} "
            f"precision={row['validation_precision']:.3f} "
            f"recall={row['validation_recall']:.3f} "
            f"f1={row['validation_f1']:.3f}"
        )
    print(f"Saved artifacts to: {ML_ARTIFACTS_DIR}")
