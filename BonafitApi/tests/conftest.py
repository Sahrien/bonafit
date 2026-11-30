from unittest import mock

import pytest

from app.database import Database
from app.emailer import Emailer
from app.security import Security
from app.services.auth import AuthService
from app.services.branding import BrandingService
from app.services.calendar import CalendarService
from app.services.catalog import CatalogService
from app.services.clients import ClientService
from app.services.evolution import EvolutionService
from app.services.forms import FormService
from app.services.accounting import AccountingService
from app.services.stats import StatsService
from app.services.tasks import TaskService

_PASSWORD = "secret"


@pytest.fixture(scope="session")
def security() -> Security:
    return Security(jwt_secret="test-jwt-secret-not-for-production-use", jwt_expire_hours=1)


@pytest.fixture(scope="session")
def password_hash(security: Security) -> str:
    return security.hash_password(_PASSWORD)


@pytest.fixture
def db() -> Database:
    database = Database("sqlite://")
    database.create_database()
    return database


@pytest.fixture
def emailer() -> Emailer:
    stub = mock.Mock(spec=Emailer)
    stub.generate_password.return_value = "temp-pass-12"
    stub.send_temporary_password.return_value = False
    return stub


@pytest.fixture
def auth_service(db: Database, security: Security, emailer: Emailer) -> AuthService:
    return AuthService(session_factory=db.session, security=security, emailer=emailer)


@pytest.fixture
def accounting_service(db: Database) -> AccountingService:
    return AccountingService(session_factory=db.session)


@pytest.fixture
def client_service(
    db: Database, security: Security, emailer: Emailer, accounting_service: AccountingService
) -> ClientService:
    return ClientService(
        session_factory=db.session,
        security=security,
        emailer=emailer,
        accounting_service=accounting_service,
    )


@pytest.fixture
def catalog_service(db: Database) -> CatalogService:
    return CatalogService(session_factory=db.session)


@pytest.fixture
def calendar_service(db: Database) -> CalendarService:
    return CalendarService(session_factory=db.session)


@pytest.fixture
def evolution_service(db: Database, tmp_path) -> EvolutionService:
    return EvolutionService(session_factory=db.session, uploads_dir=str(tmp_path))


@pytest.fixture
def form_service(db: Database) -> FormService:
    return FormService(session_factory=db.session)


@pytest.fixture
def branding_service(db: Database, tmp_path) -> BrandingService:
    return BrandingService(session_factory=db.session, uploads_dir=str(tmp_path))


@pytest.fixture
def stats_service(db: Database) -> StatsService:
    return StatsService(session_factory=db.session)


@pytest.fixture
def task_service(db: Database) -> TaskService:
    return TaskService(session_factory=db.session)
