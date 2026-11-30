from datetime import UTC, date, datetime
from unittest import mock

from fastapi.testclient import TestClient

from app.main import app
from app.schemas import ClientBonoOut, ClientOut, ClientUserOut
from app.services.clients import ClientService
from tests.api import AUTH, api

CLIENT = ClientOut(
    id="client-1",
    firstName="Marina",
    lastName="Lopez",
    email="marina.lopez@example.com",
    phone="+34000000001",
    birthdate=date(1992, 4, 18),
    sex="female",
    notes="knee",
)


def test_list_clients() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.list_clients.return_value = [CLIENT]
    with api(clients=clients) as http:
        response = http.get("/clients", headers=AUTH)
    assert response.status_code == 200
    assert response.json()[0]["firstName"] == "Marina"
    assert response.json()[0]["birthdate"] == "1992-04-18"
    assert response.json()[0]["sex"] == "female"
    clients.list_clients.assert_called_once()


def test_create_client() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.create_client.return_value = CLIENT
    with api(clients=clients) as http:
        response = http.post(
            "/clients",
            json={
                "firstName": "Marina",
                "lastName": "Lopez",
                "email": "marina.lopez@example.com",
                "phone": "+34000000001",
            },
            headers=AUTH,
        )
    assert response.status_code == 200
    clients.create_client.assert_called_once()


def test_create_client_rejects_future_birthdate() -> None:
    clients = mock.Mock(spec=ClientService)
    with api(clients=clients) as http:
        response = http.post(
            "/clients",
            json={
                "firstName": "Marina",
                "lastName": "Lopez",
                "email": "marina.lopez@example.com",
                "birthdate": "2999-01-01",
            },
            headers=AUTH,
        )
    assert response.status_code == 422
    clients.create_client.assert_not_called()


def test_create_client_user() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.create_client_user.return_value = ClientUserOut(
        id="user-c",
        clientId="client-1",
        email="marina.lopez@example.com",
        displayName="Marina Lopez",
        role="client",
        mustChangePassword=True,
        temporaryPassword="TempPass1",
    )
    with api(clients=clients) as http:
        response = http.post("/clients/client-1/user", headers=AUTH)
    assert response.status_code == 200
    body = response.json()
    assert body["clientId"] == "client-1"
    assert body["displayName"] == "Marina Lopez"
    assert body["temporaryPassword"] == "TempPass1"
    assert body["mustChangePassword"] is True
    clients.create_client_user.assert_called_once_with("client-1")


def test_reset_client_user_password() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.reset_client_user_password.return_value = ClientUserOut(
        id="user-c",
        clientId="client-1",
        email="marina.lopez@example.com",
        displayName="Marina Lopez",
        role="client",
        mustChangePassword=True,
        temporaryPassword="NewPass1",
    )
    with api(clients=clients) as http:
        response = http.post("/clients/client-1/user/reset-password", headers=AUTH)
    assert response.status_code == 200
    assert response.json()["temporaryPassword"] == "NewPass1"
    clients.reset_client_user_password.assert_called_once_with("client-1")


def test_contract_bono() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.contract_bono.return_value = ClientBonoOut(
        id="cb-m",
        clientId="client-1",
        bonoId="bono-masaje-1",
        remainingSessions=1,
        isGift=False,
        purchasedAt=datetime(2026, 9, 9, 8, 0, tzinfo=UTC),
        expiresAt=None,
    )
    with api(clients=clients) as http:
        response = http.post(
            "/client-bonos",
            json={"clientId": "client-1", "bonoId": "bono-masaje-1"},
            headers=AUTH,
        )
    assert response.status_code == 200
    assert response.json()["remainingSessions"] == 1
    clients.contract_bono.assert_called_once()


def test_delete_client() -> None:
    clients = mock.Mock(spec=ClientService)
    with api(clients=clients) as http:
        response = http.delete("/clients/client-1", headers=AUTH)
    assert response.status_code == 204
    clients.delete_client.assert_called_once()


def test_delete_client_bono() -> None:
    clients = mock.Mock(spec=ClientService)
    with api(clients=clients) as http:
        response = http.delete("/client-bonos/cb-1", headers=AUTH)
    assert response.status_code == 204
    clients.delete_client_bono.assert_called_once_with("cb-1")


def test_list_all_coupons() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.list_all_coupons.return_value = []
    with api(clients=clients) as http:
        response = http.get("/coupons", headers=AUTH)
    assert response.status_code == 200
    clients.list_all_coupons.assert_called_once()


def test_create_coupons() -> None:
    clients = mock.Mock(spec=ClientService)
    clients.create_coupons.return_value = []
    with api(clients=clients) as http:
        response = http.post(
            "/coupons",
            json={"kind": "percent", "value": 10, "clientIds": ["client-1"]},
            headers=AUTH,
        )
    assert response.status_code == 200
    clients.create_coupons.assert_called_once()


def test_delete_coupon_by_id() -> None:
    clients = mock.Mock(spec=ClientService)
    with api(clients=clients) as http:
        response = http.delete("/coupons/coupon-1", headers=AUTH)
    assert response.status_code == 204
    clients.delete_coupon.assert_called_once_with("coupon-1")


def test_clients_unauthorized_without_token() -> None:
    response = TestClient(app).get("/clients")
    assert response.status_code == 401
    assert response.json() == {"detail": "unauthorized"}
