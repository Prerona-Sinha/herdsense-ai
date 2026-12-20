"""Smoke tests for HerdSense AI FastAPI backend and Isolation Forest anomaly detection."""

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_dashboard_summary():
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        body = health.json()
        assert body["status"] == "ok"
        assert body["models_loaded"] == 4

        summary = client.get("/api/dashboard/summary")
        assert summary.status_code == 200
        data = summary.json()
        assert data["total_units"] >= 18
        assert len(data["species_breakdown"]) == 4


def test_demo_inject_and_alert_resolution():
    with TestClient(app) as client:
        animals = client.get("/api/animals?species=cattle").json()
        assert len(animals) > 0
        target_id = animals[0]["id"]

        res = client.post(
            "/api/demo/inject",
            json={"animal_id": target_id, "scenario": "fever"},
        )
        assert res.status_code == 200
        injected = res.json()
        assert injected["is_anomaly"] is True
        assert injected["risk_score"] >= 55.0
        assert injected["alert_id"] is not None

        patch_res = client.patch(
            f"/api/alerts/{injected['alert_id']}",
            json={"status": "resolved"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "resolved"
