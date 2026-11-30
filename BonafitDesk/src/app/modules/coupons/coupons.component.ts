import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, forkJoin, switchMap } from 'rxjs';
import { BonaButtonComponent } from '../../components/bona-button/bona-button.component';
import { BonaConfirm } from '../../components/bona-confirm/bona-confirm.service';
import { BonaFieldComponent } from '../../components/bona-field/bona-field.component';
import { BonaFieldDefinition } from '../../components/bona-field/bona-field.definition';
import { BonaFormComponent, BonaFormValue } from '../../components/bona-form/bona-form.component';
import {
  BonaGridAction,
  BonaGridActionEvent,
  BonaGridColumn,
  BonaGridComponent,
} from '../../components/bona-grid/bona-grid.component';
import { BonaInputTextFieldComponent } from '../../components/bona-input-text-field/bona-input-text-field.component';
import { BonaPageComponent } from '../../components/bona-page/bona-page.component';
import { BonaToast } from '../../components/bona-toast/bona-toast.service';
import { injectI18n } from '../../core/i18n/inject-i18n';
import { BonoDto } from '../../models/bono.dto';
import {
  ClientCouponBulkWriteDto,
  ClientCouponDto,
  DiscountKind,
} from '../../models/client-coupon.dto';
import { ClientDto } from '../../models/client.dto';
import { ServiceDto } from '../../models/service.dto';
import { ClientsApiService } from '../../services/clients-api.service';
import { ServicesApiService } from '../../services/services-api.service';

const TARGET_ALL = 'all';
const TARGET_SELECTED = 'selected';

const SCOPE_ANY = 'any';
const SCOPE_SERVICE = 'service';
const SCOPE_BONO = 'bono';

const EMPTY_FORM: BonaFormValue = {
  kind: 'percent',
  value: '',
  scope: SCOPE_ANY,
  serviceId: '',
  bonoId: '',
  target: TARGET_ALL,
  clientIds: '',
};

type CouponStatusFilter = 'all' | 'unused' | 'used';

@Component({
  selector: 'app-coupons',
  standalone: true,
  imports: [
    BonaPageComponent,
    BonaGridComponent,
    BonaButtonComponent,
    BonaFieldComponent,
    BonaFormComponent,
    BonaInputTextFieldComponent,
  ],
  templateUrl: './coupons.component.html',
  styleUrl: './coupons.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CouponsComponent {
  private readonly clientsApi = inject(ClientsApiService);
  private readonly servicesApi = inject(ServicesApiService);
  private readonly confirm = inject(BonaConfirm);
  private readonly toast = inject(BonaToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = injectI18n('coupons');

  get literals() {
    return this.i18n();
  }

  readonly loading = signal(true);
  readonly formOpen = signal(false);
  readonly form = signal<BonaFormValue>({ ...EMPTY_FORM });
  readonly search = signal('');
  readonly status = signal<CouponStatusFilter>('all');
  private readonly coupons = signal<ClientCouponDto[]>([]);
  private readonly clients = signal<ClientDto[]>([]);
  private readonly services = signal<ServiceDto[]>([]);
  private readonly bonos = signal<BonoDto[]>([]);

  readonly columns = computed<BonaGridColumn[]>(() => [
    { field: 'clientName', header: this.literals.client },
    { field: 'kindLabel', header: this.literals.kind },
    { field: 'valueLabel', header: this.literals.value },
    { field: 'scopeLabel', header: this.literals.scope },
    { field: 'stateLabel', header: this.literals.state },
  ]);

  readonly actions = computed<BonaGridAction[]>(() => [
    { label: this.literals.delete, action: 'delete', visible: (item) => !item['used'] },
  ]);

  readonly statusField = computed<BonaFieldDefinition>(() => ({
    key: 'status',
    label: this.literals.status,
    type: 'select',
    options: [
      { value: 'all', label: this.literals.statusAll },
      { value: 'unused', label: this.literals.statusUnused },
      { value: 'used', label: this.literals.statusUsed },
    ],
  }));

  readonly formFields = computed((): BonaFieldDefinition[] => {
    const kind = (this.form()['kind'] ?? 'percent') as DiscountKind;
    const scope = this.form()['scope'] ?? SCOPE_ANY;
    const serviceId = this.form()['serviceId'] ?? '';
    const target = this.form()['target'] ?? TARGET_ALL;
    const fields: BonaFieldDefinition[] = [
      {
        key: 'kind',
        label: this.literals.kind,
        type: 'select',
        required: true,
        options: [
          { value: 'percent', label: this.literals.percent },
          { value: 'amount', label: this.literals.amount },
        ],
      },
      {
        key: 'value',
        label: this.literals.value,
        type: 'number',
        required: true,
        suffix: kind === 'amount' ? '€' : '%',
      },
      {
        key: 'scope',
        label: this.literals.scope,
        type: 'select',
        required: true,
        options: [
          { value: SCOPE_ANY, label: this.literals.scopeAny },
          { value: SCOPE_SERVICE, label: this.literals.scopeService },
          { value: SCOPE_BONO, label: this.literals.scopeBono },
        ],
      },
    ];
    if (scope === SCOPE_SERVICE || scope === SCOPE_BONO) {
      fields.push({
        key: 'serviceId',
        label: this.literals.service,
        type: 'select',
        required: true,
        options: this.services()
          .filter((service) => service.active)
          .map((service) => ({ value: service.id, label: service.name })),
      });
    }
    if (scope === SCOPE_BONO) {
      fields.push({
        key: 'bonoId',
        label: this.literals.bono,
        type: 'select',
        required: true,
        options: this.bonos()
          .filter((bono) => bono.serviceId === serviceId)
          .map((bono) => ({ value: bono.id, label: bono.name })),
      });
    }
    fields.push({
      key: 'target',
      label: this.literals.targets,
      type: 'select',
      required: true,
      options: [
        { value: TARGET_ALL, label: this.literals.targetAll },
        { value: TARGET_SELECTED, label: this.literals.targetSelected },
      ],
    });
    if (target === TARGET_SELECTED) {
      fields.push({
        key: 'clientIds',
        label: this.literals.clients,
        type: 'checkbox-group',
        required: true,
        span: 2,
        hint: this.clients().length ? undefined : this.literals.noClients,
        options: this.clients().map((client) => ({
          value: client.id,
          label: `${client.firstName} ${client.lastName}`.trim() || client.email,
        })),
      });
    }
    return fields;
  });

  readonly rows = computed(() => {
    const clients = new Map(this.clients().map((client) => [client.id, client]));
    const services = new Map(this.services().map((service) => [service.id, service]));
    const bonos = new Map(this.bonos().map((bono) => [bono.id, bono]));
    const query = this.search().trim().toLowerCase();
    const status = this.status();
    const rows = this.coupons().map((coupon) => {
      const client = clients.get(coupon.clientId);
      const scopeLabel = coupon.bonoId
        ? (bonos.get(coupon.bonoId)?.name ?? this.literals.scopeBono)
        : coupon.serviceId
          ? (services.get(coupon.serviceId)?.name ?? this.literals.scopeService)
          : this.literals.scopeAny;
      return {
        id: coupon.id,
        clientId: coupon.clientId,
        clientName: client
          ? `${client.firstName} ${client.lastName}`.trim() || client.email
          : coupon.clientId,
        kindLabel: coupon.kind === 'percent' ? this.literals.percent : this.literals.amount,
        valueLabel: coupon.kind === 'percent' ? `${coupon.value}%` : `${coupon.value} €`,
        scopeLabel,
        stateLabel: coupon.usedAt ? this.literals.stateUsed : this.literals.stateUnused,
        used: Boolean(coupon.usedAt),
        haystack: `${client?.firstName ?? ''} ${client?.lastName ?? ''} ${scopeLabel} ${coupon.kind}`.toLowerCase(),
      };
    });
    return rows.filter((row) => {
      if (status === 'unused' && row.used) {
        return false;
      }
      if (status === 'used' && !row.used) {
        return false;
      }
      return !query || row.haystack.includes(query);
    });
  });

  constructor() {
    this.loadAll();
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  onStatus(value: string): void {
    this.status.set(value === 'used' || value === 'unused' ? value : 'all');
  }

  onCreate(): void {
    this.form.set({ ...EMPTY_FORM });
    this.formOpen.set(true);
  }

  onCancel(): void {
    this.formOpen.set(false);
    this.form.set({ ...EMPTY_FORM });
  }

  onFormChange(value: BonaFormValue): void {
    const previous = this.form();
    const nextScope = value['scope'] ?? SCOPE_ANY;
    const previousScope = previous['scope'] ?? SCOPE_ANY;
    const nextService = value['serviceId'] ?? '';
    const previousService = previous['serviceId'] ?? '';
    if (nextScope !== previousScope) {
      this.form.set({ ...value, serviceId: '', bonoId: '' });
      return;
    }
    if (nextService !== previousService) {
      this.form.set({ ...value, bonoId: '' });
      return;
    }
    this.form.set(value);
  }

  onSubmit(value: BonaFormValue): void {
    const payload = this.toPayload(value);
    if (!payload) {
      return;
    }
    const count = (payload.clientIds ?? null) === null ? this.clients().length : (payload.clientIds ?? []).length;
    this.confirm
      .open({
        title: this.literals.confirmAssignTitle,
        message:
          (payload.clientIds ?? null) === null
            ? this.literals.confirmAssignAllMessage
            : this.literals.confirmAssignSelectedMessage.replace('{count}', String(count)),
        confirmLabel: this.literals.assign,
      })
      .pipe(
        filter((ok) => ok),
        switchMap(() => this.clientsApi.createCoupons(payload)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (created) => {
          this.toast.success(
            created.length === 1
              ? this.literals.created
              : this.literals.createdMany.replace('{count}', String(created.length)),
          );
          this.formOpen.set(false);
          this.form.set({ ...EMPTY_FORM });
          this.loadCoupons();
        },
        error: () => this.toast.error(this.literals.errorSave),
      });
  }

  onAction(event: BonaGridActionEvent<Record<string, unknown>>): void {
    if (event.action !== 'delete') {
      return;
    }
    const id = String(event.item['id'] ?? '');
    if (!id) {
      return;
    }
    this.confirm
      .open({
        title: this.literals.confirmDeleteTitle,
        message: this.literals.confirmDeleteMessage,
        confirmLabel: this.literals.delete,
      })
      .pipe(
        filter((ok) => ok),
        switchMap(() => this.clientsApi.deleteCouponById(id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success(this.literals.deleted);
          this.loadCoupons();
        },
        error: () => this.toast.error(this.literals.errorDelete),
      });
  }

  private loadAll(): void {
    forkJoin({
      coupons: this.clientsApi.getAllCoupons(),
      clients: this.clientsApi.getClients(),
      services: this.servicesApi.getServices(),
      bonos: this.servicesApi.getBonos(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ coupons, clients, services, bonos }) => {
          this.coupons.set(coupons);
          this.clients.set(clients);
          this.services.set(services);
          this.bonos.set(bonos);
          this.loading.set(false);
        },
        error: () => {
          this.toast.error(this.literals.errorLoad);
          this.loading.set(false);
        },
      });
  }

  private loadCoupons(): void {
    this.clientsApi
      .getAllCoupons()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((coupons) => this.coupons.set(coupons));
  }

  private toPayload(value: BonaFormValue): ClientCouponBulkWriteDto | null {
    const kind = (value['kind'] === 'amount' ? 'amount' : 'percent') as DiscountKind;
    const amount = parseAmount(value['value'] ?? '');
    if (Number.isNaN(amount) || amount <= 0) {
      this.toast.error(this.literals.errorRequired);
      return null;
    }
    if (kind === 'percent' && amount > 100) {
      this.toast.error(this.literals.errorPercent);
      return null;
    }
    const scope = value['scope'] ?? SCOPE_ANY;
    const serviceId = (value['serviceId'] ?? '').trim();
    if ((scope === SCOPE_SERVICE || scope === SCOPE_BONO) && !serviceId) {
      this.toast.error(this.literals.errorRequired);
      return null;
    }
    const bonoId = (value['bonoId'] ?? '').trim();
    if (scope === SCOPE_BONO && !bonoId) {
      this.toast.error(this.literals.errorRequired);
      return null;
    }
    const target = value['target'] ?? TARGET_ALL;
    let clientIds: string[] | null = null;
    if (target === TARGET_SELECTED) {
      clientIds = (value['clientIds'] ?? '')
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
      if (clientIds.length === 0) {
        this.toast.error(this.literals.errorRequired);
        return null;
      }
    } else if (this.clients().length === 0) {
      this.toast.error(this.literals.noClients);
      return null;
    }
    return {
      kind,
      value: amount,
      serviceId: scope === SCOPE_ANY ? undefined : serviceId,
      bonoId: scope === SCOPE_BONO ? bonoId : undefined,
      clientIds,
    };
  }
}

function parseAmount(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  return normalized === '' ? Number.NaN : Number(normalized);
}
