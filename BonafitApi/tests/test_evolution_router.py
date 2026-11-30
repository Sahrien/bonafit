from datetime import UTC, date, datetime
from unittest import mock

from app.schemas import ClientEvolutionOut, ClientEvolutionPhotoOut
from app.services.evolution import EvolutionService
from tests.api import AUTH, api

ENTRY = ClientEvolutionOut(
    id="evo-1",
    clientId="client-1",
    date=date(2026, 9, 15),
    weightKg=61.5,
    bodyFatPercent=24,
    muscleMassPercent=38,
    waistCm=70,
    notes="ok",
    photos=[
        ClientEvolutionPhotoOut(
            id="photo-1",
            url="/uploads/evolution/client-1/evo-1/a.jpg",
            createdAt=datetime(2026, 9, 15, 10, tzinfo=UTC),
        )
    ],
    createdAt=datetime(2026, 9, 15, 10, tzinfo=UTC),
    updatedAt=datetime(2026, 9, 15, 10, tzinfo=UTC),
)


def test_list_entries() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    evolution.list_entries.return_value = [ENTRY]
    with api(evolution=evolution) as http:
        response = http.get("/clients/client-1/evolution", headers=AUTH)
    assert response.status_code == 200
    assert response.json()[0]["weightKg"] == 61.5
    assert response.json()[0]["photos"][0]["url"].startswith("/uploads/")
    evolution.list_entries.assert_called_once()


def test_create_entry() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    evolution.create_entry.return_value = ENTRY
    with api(evolution=evolution) as http:
        response = http.post(
            "/clients/client-1/evolution",
            json={"date": "2026-09-15", "weightKg": 61.5, "waistCm": 70},
            headers=AUTH,
        )
    assert response.status_code == 201
    payload = evolution.create_entry.call_args.args[1]
    assert payload.weightKg == 61.5


def test_create_entry_rejects_future_date() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    with api(evolution=evolution) as http:
        response = http.post(
            "/clients/client-1/evolution",
            json={"date": "2999-01-01"},
            headers=AUTH,
        )
    assert response.status_code == 422
    evolution.create_entry.assert_not_called()


def test_update_entry() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    evolution.update_entry.return_value = ENTRY
    with api(evolution=evolution) as http:
        response = http.put(
            "/clients/client-1/evolution/evo-1",
            json={"date": "2026-09-15", "weightKg": 61.5},
            headers=AUTH,
        )
    assert response.status_code == 200
    evolution.update_entry.assert_called_once()


def test_delete_entry() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    with api(evolution=evolution) as http:
        response = http.delete("/clients/client-1/evolution/evo-1", headers=AUTH)
    assert response.status_code == 204
    evolution.delete_entry.assert_called_once()


def test_add_photo() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    evolution.add_photo.return_value = ENTRY
    with api(evolution=evolution) as http:
        response = http.post(
            "/clients/client-1/evolution/evo-1/photos",
            files={"file": ("a.jpg", b"image-bytes", "image/jpeg")},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["photos"][0]["id"] == "photo-1"
    evolution.add_photo.assert_called_once()


def test_delete_photo() -> None:
    evolution = mock.Mock(spec=EvolutionService)
    evolution.delete_photo.return_value = ENTRY
    with api(evolution=evolution) as http:
        response = http.delete(
            "/clients/client-1/evolution/evo-1/photos/photo-1", headers=AUTH
        )
    assert response.status_code == 200
    evolution.delete_photo.assert_called_once()


def test_evolution_requires_token() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    response = TestClient(app).get("/clients/client-1/evolution")
    assert response.status_code == 401
