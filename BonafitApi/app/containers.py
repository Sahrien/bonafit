from dependency_injector import containers, providers

from app.config import Settings
from app.database import Database
from app.emailer import Emailer
from app.security import Security
from app.services.accounting import AccountingService
from app.services.auth import AuthService
from app.services.branding import BrandingService
from app.services.calendar import CalendarService
from app.services.catalog import CatalogService
from app.services.clients import ClientService
from app.services.evolution import EvolutionService
from app.services.forms import FormService
from app.services.stats import StatsService
from app.services.tasks import TaskService


class Container(containers.DeclarativeContainer):
    wiring_config = containers.WiringConfiguration(
        modules=[
            "app.routers.auth",
            "app.routers.clients",
            "app.routers.evolution",
            "app.routers.services",
            "app.routers.calendar",
            "app.routers.forms",
            "app.routers.branding",
            "app.routers.stats",
            "app.routers.accounting",
            "app.routers.tasks",
        ],
        auto_wire=False,
    )

    settings = providers.Singleton(Settings)

    db = providers.Singleton(Database, db_url=settings.provided.database_url)

    security = providers.Singleton(
        Security,
        jwt_secret=settings.provided.jwt_secret,
        jwt_expire_hours=settings.provided.jwt_expire_hours,
    )

    emailer = providers.Singleton(Emailer, settings=settings)

    auth_service = providers.Factory(
        AuthService,
        session_factory=db.provided.session,
        security=security,
        emailer=emailer,
    )

    accounting_service = providers.Factory(
        AccountingService,
        session_factory=db.provided.session,
        uploads_dir=settings.provided.uploads_dir,
    )

    client_service = providers.Factory(
        ClientService,
        session_factory=db.provided.session,
        security=security,
        emailer=emailer,
        accounting_service=accounting_service,
    )

    catalog_service = providers.Factory(
        CatalogService,
        session_factory=db.provided.session,
    )

    evolution_service = providers.Factory(
        EvolutionService,
        session_factory=db.provided.session,
        uploads_dir=settings.provided.uploads_dir,
    )

    calendar_service = providers.Factory(
        CalendarService,
        session_factory=db.provided.session,
    )

    form_service = providers.Factory(
        FormService,
        session_factory=db.provided.session,
    )

    branding_service = providers.Factory(
        BrandingService,
        session_factory=db.provided.session,
        uploads_dir=settings.provided.uploads_dir,
    )

    stats_service = providers.Factory(
        StatsService,
        session_factory=db.provided.session,
    )

    task_service = providers.Factory(
        TaskService,
        session_factory=db.provided.session,
    )
