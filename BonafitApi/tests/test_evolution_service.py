from datetime import date
from io import BytesIO

import pytest
from fastapi import UploadFile
from starlette.datastructures import Headers

from app.database import Database
from app.errors import BusinessError, ForbiddenError, NotFoundError
from app.schemas import ClientEvolutionWrite
from app.services.evolution import MAX_PHOTO_BYTES, EvolutionService
from tests.factories import (
    add_client,
    add_evolution,
    add_evolution_photo,
    admin_user,
    client_user,
)


def _write(**overrides: object) -> ClientEvolutionWrite:
    values: dict[str, object] = {
        "date": date(2026, 9, 15),
        "weightKg": 61.5,
        "bodyFatPercent": 24.0,
        "muscleMassPercent": 38.0,
        "chestCm": 90.0,
        "waistCm": 70.0,
        "hipCm": 95.0,
        "armCm": 28.0,
        "thighCm": 55.0,
        "calfCm": 35.0,
        "notes": "Primera medición",
    }
    values.update(overrides)
    return ClientEvolutionWrite(**values)


def _upload(data: bytes = b"image-bytes", content_type: str = "image/jpeg") -> UploadFile:
    return UploadFile(
        file=BytesIO(data),
        filename="photo.jpg",
        headers=Headers({"content-type": content_type}),
    )


def test_create_and_list_entries(
    evolution_service: EvolutionService, db: Database
) -> None:
    add_client(db)
    created = evolution_service.create_entry("client-1", _write(), admin_user())

    assert created.clientId == "client-1"
    assert created.weightKg == 61.5
    assert created.waistCm == 70.0
    assert created.photos == []

    rows = evolution_service.list_entries("client-1", client_user())
    assert len(rows) == 1
    assert rows[0].id == created.id
    assert rows[0].notes == "Primera medición"


def test_list_orders_newest_first(evolution_service: EvolutionService, db: Database) -> None:
    add_client(db)
    evolution_service.create_entry("client-1", _write(date=date(2026, 9, 1)), admin_user())
    evolution_service.create_entry("client-1", _write(date=date(2026, 9, 20)), admin_user())

    rows = evolution_service.list_entries("client-1", admin_user())

    assert [row.date for row in rows] == [date(2026, 9, 20), date(2026, 9, 1)]


def test_client_cannot_read_another_client(
    evolution_service: EvolutionService, db: Database
) -> None:
    add_client(db, id="client-2", email="pablo@example.com")
    add_evolution(db, client_id="client-2")
    with pytest.raises(ForbiddenError):
        evolution_service.list_entries("client-2", client_user())


def test_update_entry(evolution_service: EvolutionService, db: Database) -> None:
    add_client(db)
    add_evolution(db)
    updated = evolution_service.update_entry(
        "client-1",
        "evo-1",
        _write(weightKg=60.2, notes=""),
        client_user(),
    )
    assert updated.weightKg == 60.2
    assert updated.notes == ""


def test_delete_entry_removes_photos(
    evolution_service: EvolutionService, db: Database, tmp_path
) -> None:
    add_client(db)
    photo_path = tmp_path / "evolution/client-1/evo-1/photo.jpg"
    photo_path.parent.mkdir(parents=True)
    photo_path.write_bytes(b"x")
    add_evolution(db)
    add_evolution_photo(db)

    evolution_service.delete_entry("client-1", "evo-1", admin_user())

    assert not photo_path.exists()
    assert evolution_service.list_entries("client-1", admin_user()) == []


def test_missing_entry(evolution_service: EvolutionService, db: Database) -> None:
    add_client(db)
    with pytest.raises(NotFoundError):
        evolution_service.update_entry("client-1", "nope", _write(), admin_user())


def test_add_photo_writes_file_and_returns_url(
    evolution_service: EvolutionService, db: Database, tmp_path
) -> None:
    add_client(db)
    add_evolution(db)

    updated = evolution_service.add_photo(
        "client-1", "evo-1", _upload(), client_user()
    )

    assert len(updated.photos) == 1
    assert updated.photos[0].url.startswith("/uploads/evolution/client-1/evo-1/")
    relative = updated.photos[0].url.removeprefix("/uploads/")
    assert (tmp_path / relative).is_file()


def test_add_photo_rejects_unknown_type(
    evolution_service: EvolutionService, db: Database
) -> None:
    add_client(db)
    add_evolution(db)
    with pytest.raises(BusinessError) as exc:
        evolution_service.add_photo(
            "client-1", "evo-1", _upload(content_type="application/pdf"), admin_user()
        )
    assert exc.value.code == "evolution.invalidFileType"


def test_add_photo_rejects_oversized_file(
    evolution_service: EvolutionService, db: Database
) -> None:
    add_client(db)
    add_evolution(db)
    with pytest.raises(BusinessError) as exc:
        evolution_service.add_photo(
            "client-1", "evo-1", _upload(b"x" * (MAX_PHOTO_BYTES + 1)), admin_user()
        )
    assert exc.value.code == "evolution.fileTooLarge"


def test_add_photo_limits_gallery(
    evolution_service: EvolutionService, db: Database
) -> None:
    add_client(db)
    add_evolution(db)
    for index in range(8):
        add_evolution_photo(db, id=f"photo-{index}", path=f"photo-{index}.jpg")

    with pytest.raises(BusinessError) as exc:
        evolution_service.add_photo("client-1", "evo-1", _upload(), admin_user())
    assert exc.value.code == "evolution.tooManyPhotos"


def test_delete_photo_removes_file(
    evolution_service: EvolutionService, db: Database, tmp_path
) -> None:
    add_client(db)
    photo_path = tmp_path / "evolution/client-1/evo-1/photo.jpg"
    photo_path.parent.mkdir(parents=True)
    photo_path.write_bytes(b"x")
    add_evolution(db)
    add_evolution_photo(db)

    updated = evolution_service.delete_photo(
        "client-1", "evo-1", "evo-photo-1", admin_user()
    )

    assert updated.photos == []
    assert not photo_path.exists()
