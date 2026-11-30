from dependency_injector.wiring import inject
from fastapi import APIRouter, File, Response, UploadFile, status

from app.schemas import ClientEvolutionOut, ClientEvolutionWrite
from app.wiring import AuthSvc, AuthorizationHeader, EvolutionSvc

router = APIRouter(tags=["evolution"])


@router.get("/clients/{client_id}/evolution", response_model=list[ClientEvolutionOut])
@inject
def list_entries(
    client_id: str,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    authorization: AuthorizationHeader = None,
) -> list[ClientEvolutionOut]:
    user = auth_service.require_not_must_change(authorization)
    return evolution_service.list_entries(client_id, user)


@router.post(
    "/clients/{client_id}/evolution",
    response_model=ClientEvolutionOut,
    status_code=status.HTTP_201_CREATED,
)
@inject
def create_entry(
    client_id: str,
    payload: ClientEvolutionWrite,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    authorization: AuthorizationHeader = None,
) -> ClientEvolutionOut:
    user = auth_service.require_not_must_change(authorization)
    return evolution_service.create_entry(client_id, payload, user)


@router.put(
    "/clients/{client_id}/evolution/{entry_id}",
    response_model=ClientEvolutionOut,
)
@inject
def update_entry(
    client_id: str,
    entry_id: str,
    payload: ClientEvolutionWrite,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    authorization: AuthorizationHeader = None,
) -> ClientEvolutionOut:
    user = auth_service.require_not_must_change(authorization)
    return evolution_service.update_entry(client_id, entry_id, payload, user)


@router.delete(
    "/clients/{client_id}/evolution/{entry_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
@inject
def delete_entry(
    client_id: str,
    entry_id: str,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    authorization: AuthorizationHeader = None,
) -> Response:
    user = auth_service.require_not_must_change(authorization)
    evolution_service.delete_entry(client_id, entry_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/clients/{client_id}/evolution/{entry_id}/photos",
    response_model=ClientEvolutionOut,
)
@inject
def add_photo(
    client_id: str,
    entry_id: str,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    file: UploadFile = File(...),
    authorization: AuthorizationHeader = None,
) -> ClientEvolutionOut:
    user = auth_service.require_not_must_change(authorization)
    return evolution_service.add_photo(client_id, entry_id, file, user)


@router.delete(
    "/clients/{client_id}/evolution/{entry_id}/photos/{photo_id}",
    response_model=ClientEvolutionOut,
)
@inject
def delete_photo(
    client_id: str,
    entry_id: str,
    photo_id: str,
    evolution_service: EvolutionSvc,
    auth_service: AuthSvc,
    authorization: AuthorizationHeader = None,
) -> ClientEvolutionOut:
    user = auth_service.require_not_must_change(authorization)
    return evolution_service.delete_photo(client_id, entry_id, photo_id, user)
