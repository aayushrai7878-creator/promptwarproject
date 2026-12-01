"""Tests for FastAPI clustering, multilingual matching, and summary fallback."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
import numpy as np

import clustering
import main


def _fake_multilingual_embedder(texts: list[str]) -> np.ndarray:
    """Deterministic test embedder verifying Hinglish+Hindi+English semantic grouping."""
    vectors = []
    for raw in texts:
        text = clustering.enrich_for_embedding(raw).lower()
        is_water = any(k in text for k in ("water", "pani", "पानी", "पेयजल", "नल"))
        is_road = any(k in text for k in ("road", "pothole", "sadak", "सड़क"))
        vec = [
            1.0 if is_water else 0.0,
            1.0 if is_road else 0.0,
            0.05,
        ]
        vectors.append(vec)
    return np.asarray(vectors, dtype=np.float32)


def test_health():
    client = TestClient(main.app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_cluster_endpoint_groups_multilingual_complaints(monkeypatch):
    monkeypatch.setattr(clustering, "get_embedder", lambda: _fake_multilingual_embedder)
    client = TestClient(main.app)

    payload = {
        "complaints": [
            {"id": "CMP-1", "text": "No water supply in Ward 14", "ward": "Ward 14", "district": "Bhopal", "category": "water"},
            {"id": "CMP-2", "text": "Pani nahi aa raha hai 4 din se", "ward": "Ward 14", "district": "Bhopal", "category": "water"},
            {"id": "CMP-3", "text": "नल में पानी नहीं आ रहा है।", "ward": "Ward 14", "district": "Bhopal", "category": "water"},
            {"id": "CMP-4", "text": "Deep potholes on main road", "ward": "Ward 14", "district": "Bhopal", "category": "roads"},
        ]
    }
    res = client.post("/cluster", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["total_clusters"] == 1
    cluster = data["clusters"][0]
    assert cluster["ward"] == "Ward 14"
    assert set(cluster["member_ids"]) == {"CMP-1", "CMP-2", "CMP-3"}
    assert len(cluster["keywords"]) > 0


def test_summarize_template_fallback(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    client = TestClient(main.app)

    res = client.post(
        "/summarize",
        json={
            "ward": "Ward 14 - Govindpura",
            "category": "water",
            "keywords": ["water", "supply", "tank"],
            "complaints": ["No water supply", "Pani nahi aa raha"],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "template"
    assert data["ai_label"] == "AI suggestion, officer decides"
    assert "Ward 14 - Govindpura" in data["summary"]
