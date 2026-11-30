import pytest

from app.database import Database
from app.errors import BusinessError, NotFoundError
from app.schemas import BonoWrite, ServiceWrite
from app.services.catalog import CatalogService
from tests.factories import (
    add_appointment,
    add_bono,
    add_client,
    add_client_bono,
    add_service,
    add_trainer,
    admin_user,
    client_user,
)


def _service(**overrides: object) -> ServiceWrite:
    values: dict[str, object] = {
        "name": "EP",
        "sharesSessionPool": True,
        "allowsSingleSession": False,
        "durationMinutes": 60,
        "bookableByClient": True,
        "active": True,
    }
    values.update(overrides)
    return ServiceWrite(**values)


def test_create_and_list_services(catalog_service: CatalogService) -> None:
    created = catalog_service.create_service(_service())
    rows = catalog_service.list_services(admin_user())
    assert rows[0].id == created.id
    assert rows[0].name == "EP"


def test_forced_single_session_is_not_bookable(catalog_service: CatalogService) -> None:
    created = catalog_service.create_service(
        _service(forcesSingleSession=True, allowsSingleSession=False, bookableByClient=True)
    )
    assert created.allowsSingleSession is True
    assert created.bookableByClient is False


def test_client_cannot_see_inactive_service(catalog_service: CatalogService, db: Database) -> None:
    add_service(db, active=False)
    assert catalog_service.list_services(client_user()) == []
    with pytest.raises(NotFoundError):
        catalog_service.get_service("svc-1", client_user())
    assert catalog_service.get_service("svc-1", admin_user()).id == "svc-1"


def test_create_list_get_bono(catalog_service: CatalogService, db: Database) -> None:
    add_service(db)
    created = catalog_service.create_bono(
        BonoWrite(serviceId="svc-1", name="pack", description="", sessionCount=5, price=120)
    )
    assert created.sessionCount == 5
    assert created.giftOnly is False
    assert catalog_service.get_bono(created.id).name == "pack"
    assert len(catalog_service.list_bonos("svc-1")) == 1


def test_gift_only_bono_is_hidden_from_clients(
    catalog_service: CatalogService, db: Database
) -> None:
    add_service(db)
    add_bono(db, gift_only=True)
    assert [row.id for row in catalog_service.list_bonos("svc-1", admin_user())] == ["bono-1"]
    assert catalog_service.list_bonos("svc-1", client_user()) == []
    with pytest.raises(NotFoundError):
        catalog_service.get_bono("bono-1", client_user())


def test_delete_bono_blocked_when_contracted(catalog_service: CatalogService, db: Database) -> None:
    add_client(db)
    add_service(db)
    add_bono(db)
    add_client_bono(db)
    with pytest.raises(BusinessError) as exc:
        catalog_service.delete_bono("bono-1")
    assert exc.value.code == "bono.hasRelations"


def test_delete_bono_without_assignment(catalog_service: CatalogService, db: Database) -> None:
    add_service(db)
    add_bono(db)
    catalog_service.delete_bono("bono-1")
    with pytest.raises(NotFoundError):
        catalog_service.get_bono("bono-1")


def test_delete_service_blocked_when_has_bono(catalog_service: CatalogService, db: Database) -> None:
    add_service(db)
    add_bono(db)
    with pytest.raises(BusinessError) as exc:
        catalog_service.delete_service("svc-1")
    assert exc.value.code == "service.hasRelations"
    assert catalog_service.get_service("svc-1", admin_user()).id == "svc-1"
    assert catalog_service.get_bono("bono-1").id == "bono-1"


def test_delete_service_blocked_when_has_appointment(catalog_service: CatalogService, db: Database) -> None:
    add_trainer(db)
    add_client(db)
    add_service(db)
    add_appointment(db)
    with pytest.raises(BusinessError) as exc:
        catalog_service.delete_service("svc-1")
    assert exc.value.code == "service.hasRelations"


def test_delete_service(catalog_service: CatalogService, db: Database) -> None:
    add_service(db)
    catalog_service.delete_service("svc-1")
    with pytest.raises(NotFoundError):
        catalog_service.get_service("svc-1", admin_user())


def test_create_service_keeps_pool_flag(catalog_service: CatalogService) -> None:
    created = catalog_service.create_service(_service())
    assert created.sharesSessionPool is True
    assert created.forcesSingleSession is False


def test_create_service_always_shares_session_pool(catalog_service: CatalogService) -> None:
    created = catalog_service.create_service(_service(sharesSessionPool=False))
    assert created.sharesSessionPool is True


def test_create_service_with_sale(catalog_service: CatalogService) -> None:
    created = catalog_service.create_service(_service(saleKind="percent", saleValue=25))
    assert created.saleKind == "percent"
    assert created.saleValue == 25

