from datetime import date, datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, EmailStr, Field, PlainSerializer, model_validator

from app.booking import to_utc_iso
from app.roles import UserRole

SaleKind = Literal["none", "percent", "amount"]
ClientSex = Literal["female", "male", "other"]
DiscountKind = Literal["percent", "amount"]
AppointmentStatus = Literal["pending", "confirmed", "completed", "cancelled"]
FormQuestionType = Literal[
    "text",
    "shortText",
    "fullName",
    "email",
    "phone",
    "date",
    "number",
    "address",
    "yesno",
    "dropdown",
    "singleChoice",
    "multipleChoice",
    "ranking",
    "terms",
    "heading",
]
FORM_HEADING_TYPE = "heading"
FORM_OPTION_TYPES: frozenset[str] = frozenset(
    {"dropdown", "singleChoice", "multipleChoice", "ranking"}
)
FormAssignmentStatus = Literal["pending", "completed"]
TaskStatus = Literal["pending", "inProgress", "done"]


IsoDateTime = Annotated[
    datetime,
    PlainSerializer(lambda value: to_utc_iso(value), return_type=str, when_used="json"),
]


def camel_config(**kwargs) -> ConfigDict:
    return ConfigDict(populate_by_name=True, from_attributes=True, **kwargs)


class TrainerOut(BaseModel):
    model_config = camel_config()
    id: str
    name: str
    concurrentCapacity: int = Field(ge=1, default=1)


class TrainerWrite(BaseModel):
    model_config = camel_config()
    name: str
    concurrentCapacity: int = Field(ge=1)


class ClientOut(BaseModel):
    model_config = camel_config()
    id: str
    firstName: str
    lastName: str
    email: EmailStr
    phone: str
    birthdate: date | None = None
    sex: ClientSex | None = None
    notes: str = ""
    instantConfirm: bool = False
    hasUser: bool = False


class ClientUserOut(BaseModel):
    model_config = camel_config()
    id: str
    clientId: str
    email: EmailStr
    displayName: str
    role: UserRole
    mustChangePassword: bool = True
    temporaryPassword: str


class ClientWrite(BaseModel):
    model_config = camel_config()
    firstName: str = Field(min_length=1)
    lastName: str = Field(min_length=1)
    email: EmailStr
    phone: str = ""
    birthdate: date | None = None
    sex: ClientSex | None = None
    notes: str = ""
    instantConfirm: bool = False

    @model_validator(mode="after")
    def valid_birthdate(self) -> Self:
        if self.birthdate is not None and self.birthdate > date.today():
            raise ValueError("birthdate cannot be in the future")
        return self


class AuthUserOut(BaseModel):
    model_config = camel_config()
    id: str
    displayName: str
    role: UserRole
    trainerId: str | None = None
    clientId: str | None = None
    email: str | None = None
    mustChangePassword: bool = False
    language: Literal["es", "en"] = "es"


class AuthSessionOut(BaseModel):
    model_config = camel_config()
    user: AuthUserOut
    token: str


class LoginRequest(BaseModel):
    model_config = camel_config()
    email: EmailStr
    password: str = Field(min_length=1)


class ForgotPasswordRequest(BaseModel):
    model_config = camel_config()
    email: EmailStr


class ChangePasswordRequest(BaseModel):
    model_config = camel_config()
    currentPassword: str = ""
    newPassword: str = Field(min_length=8)


class AuthMePatch(BaseModel):
    model_config = camel_config()
    language: Literal["es", "en"]


class LocalizedText(BaseModel):
    model_config = camel_config()
    es: str = ""
    en: str = ""


class ServiceI18n(BaseModel):
    model_config = camel_config()
    name: LocalizedText | None = None


class ServiceOut(BaseModel):
    model_config = camel_config()
    id: str
    name: str
    sharesSessionPool: bool = True
    forcesSingleSession: bool = False
    allowsSingleSession: bool
    singleSessionPrice: float | None = None
    durationMinutes: int
    bookableByClient: bool
    active: bool = True
    saleKind: SaleKind = "none"
    saleValue: float = 0
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class ServiceWrite(BaseModel):
    model_config = camel_config()
    name: str
    sharesSessionPool: bool = True
    forcesSingleSession: bool = False
    allowsSingleSession: bool = False
    singleSessionPrice: float | None = None
    durationMinutes: int = Field(gt=0)
    bookableByClient: bool = True
    active: bool = True
    saleKind: SaleKind = "none"
    saleValue: float = Field(ge=0, default=0)
    i18n: dict[str, dict[str, str]] | None = None

    @model_validator(mode="after")
    def valid_sale(self) -> Self:
        if self.saleKind == "none":
            self.saleValue = 0
            return self
        if self.saleKind == "percent" and self.saleValue > 100:
            raise ValueError("sale percent cannot exceed 100")
        return self


class BonoOut(BaseModel):
    model_config = camel_config()
    id: str
    serviceId: str
    name: str
    description: str
    sessionCount: int
    price: float
    giftOnly: bool = False
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class BonoWrite(BaseModel):
    model_config = camel_config()
    serviceId: str
    name: str
    description: str = ""
    sessionCount: int = Field(gt=0)
    price: float = Field(ge=0)
    i18n: dict[str, dict[str, str]] | None = None


class ClientBonoOut(BaseModel):
    model_config = camel_config()
    id: str
    clientId: str
    bonoId: str
    remainingSessions: int
    isGift: bool = False
    purchasedAt: IsoDateTime
    expiresAt: IsoDateTime | None = None
    listPrice: float | None = None
    paidPrice: float | None = None
    couponId: str | None = None


class ContractBono(BaseModel):
    model_config = camel_config()
    clientId: str
    bonoId: str | None = None
    serviceId: str | None = None
    remainingSessions: int | None = Field(default=None, ge=1)
    isGift: bool = False
    price: float | None = Field(default=None, gt=0)
    couponId: str | None = None


class ClientBonoPatch(BaseModel):
    model_config = camel_config()
    remainingSessions: int = Field(ge=0)
    expiresAt: datetime | None = None


class ClientCouponOut(BaseModel):
    model_config = camel_config()
    id: str
    clientId: str
    kind: DiscountKind
    value: float
    serviceId: str | None = None
    bonoId: str | None = None
    usedAt: IsoDateTime | None = None


class ClientCouponWrite(BaseModel):
    model_config = camel_config()
    kind: DiscountKind
    value: float = Field(gt=0)
    serviceId: str | None = None
    bonoId: str | None = None

    @model_validator(mode="after")
    def valid_coupon(self) -> Self:
        if self.serviceId and self.bonoId:
            raise ValueError("coupon cannot target both a service and a pack")
        if self.kind == "percent" and self.value > 100:
            raise ValueError("coupon percent cannot exceed 100")
        return self


class ClientCouponBulkWrite(ClientCouponWrite):
    """Assign the same coupon to some clients, or to every client when omitted."""

    clientIds: list[str] | None = None

    @model_validator(mode="after")
    def valid_client_ids(self) -> Self:
        if self.clientIds is not None and not self.clientIds:
            raise ValueError("select at least one client")
        return self


class ClientEvolutionPhotoOut(BaseModel):
    model_config = camel_config()
    id: str
    url: str
    createdAt: IsoDateTime


class ClientEvolutionOut(BaseModel):
    model_config = camel_config()
    id: str
    clientId: str
    date: date
    weightKg: float | None = None
    bodyFatPercent: float | None = None
    muscleMassPercent: float | None = None
    chestCm: float | None = None
    waistCm: float | None = None
    hipCm: float | None = None
    armCm: float | None = None
    thighCm: float | None = None
    calfCm: float | None = None
    notes: str = ""
    photos: list[ClientEvolutionPhotoOut] = Field(default_factory=list)
    createdAt: IsoDateTime
    updatedAt: IsoDateTime


class ClientEvolutionWrite(BaseModel):
    model_config = camel_config()
    date: date
    weightKg: float | None = Field(default=None, gt=0, le=500)
    bodyFatPercent: float | None = Field(default=None, ge=0, le=100)
    muscleMassPercent: float | None = Field(default=None, ge=0, le=100)
    chestCm: float | None = Field(default=None, gt=0, le=300)
    waistCm: float | None = Field(default=None, gt=0, le=300)
    hipCm: float | None = Field(default=None, gt=0, le=300)
    armCm: float | None = Field(default=None, gt=0, le=300)
    thighCm: float | None = Field(default=None, gt=0, le=300)
    calfCm: float | None = Field(default=None, gt=0, le=300)
    notes: str = ""

    @model_validator(mode="after")
    def valid_date(self) -> Self:
        if self.date > date.today():
            raise ValueError("evolution date cannot be in the future")
        return self


class SessionBalanceOut(BaseModel):
    model_config = camel_config()
    serviceId: str
    remainingSessions: int


class AppointmentOut(BaseModel):
    model_config = camel_config()
    id: str
    trainerId: str
    clientId: str
    serviceId: str
    clientBonoId: str | None = None
    isGift: bool = False
    startsAt: IsoDateTime
    endsAt: IsoDateTime
    location: str
    status: AppointmentStatus
    notes: str = ""


class AppointmentWrite(BaseModel):
    model_config = camel_config()
    trainerId: str
    clientId: str
    serviceId: str
    clientBonoId: str | None = None
    startsAt: datetime
    endsAt: datetime | None = None
    location: str | None = None
    status: AppointmentStatus | None = None
    notes: str | None = None


class AvailabilitySlotOut(BaseModel):
    model_config = camel_config()
    trainerId: str
    startsAt: str
    endsAt: str


class BookingSettingsOut(BaseModel):
    model_config = camel_config()
    id: str
    nextDayCutoffTime: str
    defaultLocation: str


class BookingSettingsWrite(BaseModel):
    model_config = camel_config()
    nextDayCutoffTime: str
    defaultLocation: str


ColorScheme = Literal["light", "dark", "system"]
FontChoice = Literal[
    "inter",
    "montserrat",
    "manrope",
    "jost",
    "lato",
    "poppins",
    "nunito-sans",
    "work-sans",
    "dm-sans",
    "raleway",
    "outfit",
    "josefin-sans",
    "rubik",
    "lora",
    "playfair",
    "merriweather",
    "cormorant-garamond",
    "crimson-pro",
    "libre-baskerville",
    "jetbrains-mono",
    "bebas-neue",
    "space-mono",
]


class BrandingOut(BaseModel):
    model_config = camel_config()
    id: str
    studioName: str
    slogan: str
    primaryHex: str
    primaryHexDark: str
    primaryContainerHex: str
    primaryContainerHexDark: str
    accentHex: str
    accentHexDark: str
    surfaceHex: str
    surfaceHexDark: str
    colorScheme: ColorScheme
    headingFont: FontChoice
    bodyFont: FontChoice
    logoUrl: str | None = None
    logoDarkUrl: str | None = None
    faviconUrl: str | None = None
    faviconDarkUrl: str | None = None
    updatedAt: IsoDateTime


class BrandingWrite(BaseModel):
    model_config = camel_config()
    studioName: str = Field(min_length=1, max_length=120)
    slogan: str = Field(max_length=200)
    primaryHex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    primaryHexDark: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    primaryContainerHex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    primaryContainerHexDark: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    accentHex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    accentHexDark: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    surfaceHex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    surfaceHexDark: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    colorScheme: ColorScheme
    headingFont: FontChoice = "inter"
    bodyFont: FontChoice = "inter"


class BrandingTypographyWrite(BaseModel):
    model_config = camel_config()
    headingFont: FontChoice
    bodyFont: FontChoice


class TrainerScheduleOut(BaseModel):
    model_config = camel_config()
    id: str
    trainerId: str
    weekday: int
    startTime: str
    endTime: str


class TrainerScheduleWrite(BaseModel):
    model_config = camel_config()
    trainerId: str
    weekday: int = Field(ge=1, le=7)
    startTime: str
    endTime: str


class ScheduleDateWindowOut(BaseModel):
    model_config = camel_config()
    id: str
    trainerId: str
    date: date
    startTime: str
    endTime: str
    note: str = ""


class ScheduleDateWindowWrite(BaseModel):
    model_config = camel_config()
    trainerId: str
    date: date
    startTime: str
    endTime: str
    note: str = ""


class ScheduleAbsenceOut(BaseModel):
    model_config = camel_config()
    id: str
    trainerId: str
    startsOn: date
    endsOn: date
    reason: Literal["vacation", "personal", "sick", "unknown"]
    note: str = ""


class ScheduleAbsenceWrite(BaseModel):
    model_config = camel_config()
    trainerId: str
    startsOn: date
    endsOn: date
    reason: Literal["vacation", "personal", "sick", "unknown"]
    note: str = ""


class PublicHolidayOut(BaseModel):
    model_config = camel_config()
    id: str
    date: date
    name: str


class PublicHolidayWrite(BaseModel):
    model_config = camel_config()
    date: date
    name: str = Field(min_length=1, max_length=200)


class ResolvedWindowOut(BaseModel):
    model_config = camel_config()
    startTime: str
    endTime: str


class ResolvedDayOut(BaseModel):
    model_config = camel_config()
    trainerId: str
    date: date
    windows: list[ResolvedWindowOut]
    source: Literal["template", "override", "absence", "holiday"]
    reason: Literal["vacation", "personal", "sick", "unknown", "publicHoliday"] | None = None


class ScheduleHoursDayOut(BaseModel):
    model_config = camel_config()
    trainerId: str
    date: date
    minutes: int


class ScheduleHoursTrainerOut(BaseModel):
    model_config = camel_config()
    trainerId: str
    totalMinutes: int
    averageMinutesPerDay: float


class ScheduleHoursOut(BaseModel):
    model_config = camel_config()
    days: list[ScheduleHoursDayOut]
    totals: list[ScheduleHoursTrainerOut]
    totalMinutes: int
    averageMinutesPerDay: float


class FormQuestionOptionIn(BaseModel):
    model_config = camel_config()
    id: str | None = None
    label: str
    sortOrder: int
    i18n: dict[str, dict[str, str]] | None = None


class FormQuestionIn(BaseModel):
    model_config = camel_config()
    id: str | None = None
    prompt: str
    type: FormQuestionType
    required: bool = False
    sortOrder: int
    options: list[FormQuestionOptionIn] | None = None
    i18n: dict[str, dict[str, str]] | None = None

    @model_validator(mode="after")
    def option_types_need_choices(self) -> Self:
        if self.type == FORM_HEADING_TYPE:
            self.required = False
            self.options = None
            return self
        if self.type in FORM_OPTION_TYPES:
            filled = [option for option in (self.options or []) if option.label.strip()]
            if len(filled) < 2:
                raise ValueError("choice questions need at least two options")
        return self


class FormWrite(BaseModel):
    model_config = camel_config()
    title: str
    description: str = ""
    questions: list[FormQuestionIn]
    i18n: dict[str, dict[str, str]] | None = None


class FormQuestionOptionOut(BaseModel):
    model_config = camel_config()
    id: str
    label: str
    sortOrder: int
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class FormQuestionOut(BaseModel):
    model_config = camel_config()
    id: str
    prompt: str
    type: FormQuestionType
    required: bool
    sortOrder: int
    options: list[FormQuestionOptionOut] | None = None
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class FormOut(BaseModel):
    model_config = camel_config()
    id: str
    title: str
    description: str
    questions: list[FormQuestionOut]
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class FormAnswerIn(BaseModel):
    model_config = camel_config()
    questionId: str
    value: str


class FormAnswerOut(BaseModel):
    model_config = camel_config()
    questionId: str
    value: str


class FormAssignmentOut(BaseModel):
    model_config = camel_config()
    id: str
    formId: str
    clientId: str
    title: str
    description: str = ""
    questions: list[FormQuestionOut]
    status: FormAssignmentStatus
    assignedAt: IsoDateTime
    submittedAt: IsoDateTime | None = None
    answers: list[FormAnswerOut]
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class AssignFormIn(BaseModel):
    model_config = camel_config()
    formId: str
    clientIds: list[str]


class SubmitFormIn(BaseModel):
    model_config = camel_config()
    answers: list[FormAnswerIn]


class TaskOut(BaseModel):
    model_config = camel_config()
    id: str
    title: str
    description: str = ""
    status: TaskStatus
    createdById: str
    createdByName: str
    createdAt: IsoDateTime
    updatedAt: IsoDateTime
    completedAt: IsoDateTime | None = None


class TaskWrite(BaseModel):
    model_config = camel_config()
    title: str = Field(min_length=1, max_length=200)
    description: str = ""
    status: TaskStatus = "pending"


class TaskPatch(BaseModel):
    model_config = camel_config()
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: TaskStatus | None = None


AccountingPreset = Literal["7d", "30d", "month", "quarter", "90d", "year"]
AccountingKind = Literal["income", "expense"]
AccountingVatRegime = Literal["unknown", "taxable", "exempt"]
AccountingPaymentStatus = Literal["paid", "pending", "partial"]
AccountingPaymentMethod = Literal["cash", "transfer", "bizum", "pos", "other"]
AccountingSource = Literal["manual", "client_bono"]
AccountingReportKind = Literal["pyg", "vat", "cash", "income-book", "expense-book"]
StatsPreset = Literal["7d", "30d", "month", "90d"]
StatsRankKind = Literal["service", "pack"]


class StatsSeriesPointOut(BaseModel):
    model_config = camel_config()
    bucket: str
    paidRevenue: float


class StatsRankItemOut(BaseModel):
    model_config = camel_config()
    kind: StatsRankKind
    id: str
    name: str
    paidRevenue: float
    units: int


class StatsMixSliceOut(BaseModel):
    model_config = camel_config()
    units: int
    paidRevenue: float


class StatsMixOut(BaseModel):
    model_config = camel_config()
    packs: StatsMixSliceOut
    singles: StatsMixSliceOut
    gifts: StatsMixSliceOut


class StatsEconomyOut(BaseModel):
    model_config = camel_config()
    paidRevenue: float
    previousPaidRevenue: float
    revenueDelta: float
    averageTicket: float
    discountRate: float | None
    paidCount: int
    previousPaidCount: int
    series: list[StatsSeriesPointOut]
    ranking: list[StatsRankItemOut]
    mix: StatsMixOut


class StatsHeatCellOut(BaseModel):
    model_config = camel_config()
    weekday: int
    hour: int
    count: int


class StatsStatusCountOut(BaseModel):
    model_config = camel_config()
    status: AppointmentStatus
    count: int
    previousCount: int


class StatsTrainerOccupancyOut(BaseModel):
    model_config = camel_config()
    trainerId: str
    name: str
    bookedMinutes: int
    scheduleMinutes: int
    occupancyRate: float | None


class StatsEmptySlotOut(BaseModel):
    model_config = camel_config()
    weekday: int
    startTime: str
    endTime: str
    emptyDays: int
    scheduledDays: int


class StatsAgendaOut(BaseModel):
    model_config = camel_config()
    appointmentCount: int
    previousAppointmentCount: int
    occupancyRate: float | None
    previousOccupancyRate: float | None
    heatmap: list[StatsHeatCellOut]
    heatmapHours: list[int]
    statuses: list[StatsStatusCountOut]
    trainers: list[StatsTrainerOccupancyOut]
    emptySlots: list[StatsEmptySlotOut]


class StatsAtRiskOut(BaseModel):
    model_config = camel_config()
    clientId: str
    name: str
    reason: Literal["expiring", "noSessions"]
    remainingSessions: int
    expiresAt: IsoDateTime | None = None


class StatsClientsOut(BaseModel):
    model_config = camel_config()
    activeCount: int
    previousActiveCount: int
    newCount: int
    previousNewCount: int
    recurringCount: int
    previousRecurringCount: int
    formsPending: int
    formsCompleted: int
    previousFormsCompleted: int
    atRisk: list[StatsAtRiskOut]


class StatsOut(BaseModel):
    model_config = camel_config()
    timezone: str
    preset: StatsPreset
    from_: IsoDateTime = Field(alias="from", serialization_alias="from")
    to: IsoDateTime
    previousFrom: IsoDateTime
    previousTo: IsoDateTime
    economy: StatsEconomyOut
    agenda: StatsAgendaOut
    clients: StatsClientsOut


class AccountingPeriodLockOut(BaseModel):
    model_config = camel_config()
    year: int
    month: int


class AccountingSettingsOut(BaseModel):
    model_config = camel_config()
    legalName: str
    taxId: str | None = None
    address: str | None = None
    vatRegime: AccountingVatRegime
    defaultVatRate: float
    fiscalYearStartMonth: int
    defaultRecurringDay: int
    currency: str
    notes: str | None = None
    locks: list[AccountingPeriodLockOut]


class AccountingSettingsWrite(BaseModel):
    model_config = camel_config()
    legalName: str
    taxId: str | None = None
    address: str | None = None
    vatRegime: AccountingVatRegime = "unknown"
    defaultVatRate: float = 0
    fiscalYearStartMonth: int = 1
    defaultRecurringDay: int = 1
    notes: str | None = None


class AccountingCategoryOut(BaseModel):
    model_config = camel_config()
    id: str
    kind: AccountingKind
    name: str
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)
    active: bool
    sortOrder: int
    system: bool


class AccountingCategoryWrite(BaseModel):
    model_config = camel_config()
    kind: AccountingKind
    name: str
    i18n: dict[str, dict[str, str]] = Field(default_factory=dict)


class AccountingCategoryPatch(BaseModel):
    model_config = camel_config()
    name: str | None = None
    active: bool | None = None
    i18n: dict[str, dict[str, str]] | None = None


class AccountingEntryOut(BaseModel):
    model_config = camel_config()
    id: str
    type: AccountingKind
    date: IsoDateTime
    concept: str
    notes: str
    categoryId: str
    categoryName: str
    counterpartyName: str
    clientId: str | None = None
    source: AccountingSource
    sourceId: str | None = None
    amount: float
    vatRate: float
    vatAmount: float
    netAmount: float
    paymentStatus: AccountingPaymentStatus
    paidAmount: float
    paymentMethod: AccountingPaymentMethod
    recurring: bool
    recurringDay: int | None = None
    originLabel: str | None = None


class AccountingEntryWrite(BaseModel):
    model_config = camel_config()
    type: AccountingKind
    date: IsoDateTime
    concept: str
    notes: str = ""
    categoryId: str
    counterpartyName: str = ""
    clientId: str | None = None
    amount: float
    vatRate: float | None = None
    paymentStatus: AccountingPaymentStatus = "paid"
    paidAmount: float | None = None
    paymentMethod: AccountingPaymentMethod = "other"
    recurring: bool = False
    recurringDay: int | None = None


class AccountingEntryPatch(BaseModel):
    model_config = camel_config()
    date: IsoDateTime | None = None
    concept: str | None = None
    notes: str | None = None
    categoryId: str | None = None
    counterpartyName: str | None = None
    clientId: str | None = None
    amount: float | None = None
    vatRate: float | None = None
    paymentStatus: AccountingPaymentStatus | None = None
    paidAmount: float | None = None
    paymentMethod: AccountingPaymentMethod | None = None
    recurring: bool | None = None
    recurringDay: int | None = None


class AccountingSeriesPointOut(BaseModel):
    model_config = camel_config()
    bucket: str
    income: float
    expense: float
    result: float


class AccountingBreakdownOut(BaseModel):
    model_config = camel_config()
    categoryId: str
    name: str
    kind: AccountingKind
    amount: float


class AccountingKpisOut(BaseModel):
    model_config = camel_config()
    income: float
    expense: float
    result: float
    paidIncome: float
    pendingIncome: float
    previousIncome: float
    previousExpense: float
    previousResult: float
    incomeDelta: float
    expenseDelta: float
    resultDelta: float
    vatCollected: float
    vatDeductible: float
    vatNet: float


class AccountingSummaryOut(BaseModel):
    model_config = camel_config()
    timezone: str
    preset: AccountingPreset
    from_: IsoDateTime = Field(alias="from", serialization_alias="from")
    to: IsoDateTime
    previousFrom: IsoDateTime
    previousTo: IsoDateTime
    disclaimer: str
    kpis: AccountingKpisOut
    series: list[AccountingSeriesPointOut]
    breakdown: list[AccountingBreakdownOut]


class AccountingSyncOut(BaseModel):
    model_config = camel_config()
    created: int
    skippedExisting: int
    skippedLocked: int


class AccountingRecurringOut(BaseModel):
    model_config = camel_config()
    created: int
    skippedExisting: int


class AccountingPeriodWrite(BaseModel):
    model_config = camel_config()
    year: int
    month: int | None = None
    quarter: int | None = None


class AccountingReportOut(BaseModel):
    model_config = camel_config()
    kind: AccountingReportKind
    preset: AccountingPreset
    from_: IsoDateTime = Field(alias="from", serialization_alias="from")
    to: IsoDateTime
    title: str
    disclaimer: str
    legalName: str
    kpis: AccountingKpisOut
    breakdown: list[AccountingBreakdownOut]
    entries: list[AccountingEntryOut]
