from typing import Annotated

from fastapi import Depends, Header
from dependency_injector.wiring import Provide

from app.containers import Container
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

AuthSvc = Annotated[AuthService, Depends(Provide[Container.auth_service])]
ClientSvc = Annotated[ClientService, Depends(Provide[Container.client_service])]
EvolutionSvc = Annotated[EvolutionService, Depends(Provide[Container.evolution_service])]
CatalogSvc = Annotated[CatalogService, Depends(Provide[Container.catalog_service])]
CalendarSvc = Annotated[CalendarService, Depends(Provide[Container.calendar_service])]
FormSvc = Annotated[FormService, Depends(Provide[Container.form_service])]
BrandingSvc = Annotated[BrandingService, Depends(Provide[Container.branding_service])]
StatsSvc = Annotated[StatsService, Depends(Provide[Container.stats_service])]
AccountingSvc = Annotated[AccountingService, Depends(Provide[Container.accounting_service])]
TaskSvc = Annotated[TaskService, Depends(Provide[Container.task_service])]
AuthorizationHeader = Annotated[str | None, Header()]
