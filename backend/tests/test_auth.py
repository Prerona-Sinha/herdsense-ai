"""Auth guard tests that do not need network access."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_me_requires_token():
    assert client.get("/api/me").status_code == 401


def test_me_rejects_malformed_header():
    resp = client.get("/api/me", headers={"Authorization": "Token abc"})
    assert resp.status_code == 401
