from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import SessionFactory
from app.errors import BusinessError, ForbiddenError, NotFoundError
from app.identity import CurrentUser, utcnow
from app.models import Client, ClientEvolution, ClientEvolutionPhoto
from app.roles import UserRole
from app.schemas import ClientEvolutionOut, ClientEvolutionWrite
from app.serializers import evolution_out

MAX_PHOTO_BYTES = 8 * 1024 * 1024
ALLOWED_PHOTO_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_PHOTOS_PER_ENTRY = 8


class EvolutionService:
    def __init__(self, session_factory: SessionFactory, uploads_dir: str) -> None:
        self._session_factory = session_factory
        self._uploads_dir = Path(uploads_dir)

    def list_entries(self, client_id: str, user: CurrentUser) -> list[ClientEvolutionOut]:
        with self._session_factory() as db:
            _assert_access(client_id, user)
            _client_or_404(db, client_id)
            rows = db.scalars(
                select(ClientEvolution)
                .options(selectinload(ClientEvolution.photos))
                .where(ClientEvolution.client_id == client_id)
                .order_by(ClientEvolution.date.desc(), ClientEvolution.created_at.desc())
            ).all()
            return [evolution_out(row) for row in rows]

    def create_entry(
        self, client_id: str, payload: ClientEvolutionWrite, user: CurrentUser
    ) -> ClientEvolutionOut:
        with self._session_factory() as db:
            _assert_access(client_id, user)
            _client_or_404(db, client_id)
            now = utcnow()
            row = ClientEvolution(
                client_id=client_id,
                created_at=now,
                updated_at=now,
            )
            _apply(row, payload)
            db.add(row)
            db.flush()
            return evolution_out(row)

    def update_entry(
        self, client_id: str, entry_id: str, payload: ClientEvolutionWrite, user: CurrentUser
    ) -> ClientEvolutionOut:
        with self._session_factory() as db:
            _assert_access(client_id, user)
            row = _entry_or_404(db, client_id, entry_id)
            _apply(row, payload)
            row.updated_at = utcnow()
            db.flush()
            return evolution_out(row)

    def delete_entry(self, client_id: str, entry_id: str, user: CurrentUser) -> None:
        paths: list[str] = []
        with self._session_factory() as db:
            _assert_access(client_id, user)
            row = _entry_or_404(db, client_id, entry_id)
            paths = [photo.path for photo in row.photos]
            db.delete(row)
        for path in paths:
            _unlink(self._uploads_dir, path)

    def add_photo(
        self, client_id: str, entry_id: str, upload: UploadFile, user: CurrentUser
    ) -> ClientEvolutionOut:
        extension = ALLOWED_PHOTO_TYPES.get((upload.content_type or "").lower())
        if extension is None:
            raise BusinessError("evolution.invalidFileType", 400)
        data = upload.file.read(MAX_PHOTO_BYTES + 1)
        if len(data) > MAX_PHOTO_BYTES:
            raise BusinessError("evolution.fileTooLarge", 400)
        if not data:
            raise BusinessError("evolution.invalidFileType", 400)

        with self._session_factory() as db:
            _assert_access(client_id, user)
            entry = _entry_or_404(db, client_id, entry_id)
            if len(entry.photos) >= MAX_PHOTOS_PER_ENTRY:
                raise BusinessError("evolution.tooManyPhotos", 400)
            relative = f"evolution/{client_id}/{entry.id}/{uuid4().hex}{extension}"
            destination = self._uploads_dir / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            try:
                destination.write_bytes(data)
                photo = ClientEvolutionPhoto(
                    evolution_id=entry.id,
                    path=relative,
                    content_type=(upload.content_type or "").lower(),
                    created_at=utcnow(),
                )
                entry.photos.append(photo)
                entry.updated_at = utcnow()
                db.flush()
            except Exception:
                destination.unlink(missing_ok=True)
                raise
            return evolution_out(entry)

    def delete_photo(
        self, client_id: str, entry_id: str, photo_id: str, user: CurrentUser
    ) -> ClientEvolutionOut:
        path: str | None = None
        with self._session_factory() as db:
            _assert_access(client_id, user)
            entry = _entry_or_404(db, client_id, entry_id)
            photo = next((item for item in entry.photos if item.id == photo_id), None)
            if photo is None:
                raise NotFoundError("evolution-photo", photo_id)
            path = photo.path
            entry.photos.remove(photo)
            db.delete(photo)
            entry.updated_at = utcnow()
            db.flush()
            result = evolution_out(entry)
        if path:
            _unlink(self._uploads_dir, path)
        return result


def _apply(row: ClientEvolution, payload: ClientEvolutionWrite) -> None:
    row.date = payload.date
    row.weight_kg = payload.weightKg
    row.body_fat_percent = payload.bodyFatPercent
    row.muscle_mass_percent = payload.muscleMassPercent
    row.chest_cm = payload.chestCm
    row.waist_cm = payload.waistCm
    row.hip_cm = payload.hipCm
    row.arm_cm = payload.armCm
    row.thigh_cm = payload.thighCm
    row.calf_cm = payload.calfCm
    row.notes = payload.notes.strip()


def _assert_access(client_id: str, user: CurrentUser) -> None:
    if user.role == UserRole.CLIENT and user.client_id != client_id:
        raise ForbiddenError()


def _client_or_404(db: Session, client_id: str) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise NotFoundError("client", client_id)
    return client


def _entry_or_404(db: Session, client_id: str, entry_id: str) -> ClientEvolution:
    row = db.get(ClientEvolution, entry_id)
    if row is None or row.client_id != client_id:
        raise NotFoundError("evolution", entry_id)
    return row


def _unlink(uploads_dir: Path, path: str) -> None:
    target = uploads_dir / path
    if target.is_file():
        target.unlink()
