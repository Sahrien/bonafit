import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { of } from 'rxjs';
import { BonaToast } from '../../components/bona-toast/bona-toast.service';
import { provideDeskTranslate } from '../../core/i18n/provide-desk-translate';
import { ClientCouponDto } from '../../models/client-coupon.dto';
import { ClientsApiService } from '../../services/clients-api.service';
import { ServicesApiService } from '../../services/services-api.service';
import { provideBonaFeedbackTesting } from '../../testing/bona-feedback';
import { MOCK_BONOS, MOCK_CLIENTS, MOCK_SERVICES } from '../../testing/fixtures';
import { CouponsComponent } from './coupons.component';
import { COUPONS_LITERALS } from './coupons.literals';

const UNUSED: ClientCouponDto = {
  id: 'coupon-1',
  clientId: 'client-1',
  kind: 'percent',
  value: 10,
  usedAt: null,
};

const USED: ClientCouponDto = {
  id: 'coupon-2',
  clientId: 'client-2',
  kind: 'amount',
  value: 15,
  serviceId: 'svc-ep',
  usedAt: '2026-09-20T10:00:00.000Z',
};

describe('CouponsComponent', () => {
  let clientsApi: jasmine.SpyObj<ClientsApiService>;
  let servicesApi: jasmine.SpyObj<ServicesApiService>;
  let toast: jasmine.SpyObj<BonaToast>;

  beforeEach(async () => {
    const feedback = provideBonaFeedbackTesting();
    toast = feedback.toast;
    clientsApi = jasmine.createSpyObj('ClientsApiService', [
      'getAllCoupons',
      'getClients',
      'createCoupons',
      'deleteCouponById',
    ]);
    servicesApi = jasmine.createSpyObj('ServicesApiService', ['getServices', 'getBonos']);
    clientsApi.getAllCoupons.and.returnValue(of([UNUSED, USED]));
    clientsApi.getClients.and.returnValue(of(MOCK_CLIENTS));
    clientsApi.createCoupons.and.returnValue(of([UNUSED]));
    clientsApi.deleteCouponById.and.returnValue(of(void 0));
    servicesApi.getServices.and.returnValue(of(MOCK_SERVICES));
    servicesApi.getBonos.and.returnValue(of(MOCK_BONOS));

    await TestBed.configureTestingModule({
      imports: [CouponsComponent],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideDeskTranslate(),
        provideRouter([{ path: 'admin/cupones', component: CouponsComponent }]),
        { provide: ClientsApiService, useValue: clientsApi },
        { provide: ServicesApiService, useValue: servicesApi },
        ...feedback.providers,
      ],
    }).compileComponents();
  });

  it('lists coupons with client and state', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    expect(clientsApi.getAllCoupons).toHaveBeenCalled();
    const text = harness.routeNativeElement?.textContent ?? '';
    expect(text).toContain(COUPONS_LITERALS.title);
    expect(text).toContain('Marina Lopez');
    expect(text).toContain('10%');
    expect(text).toContain(COUPONS_LITERALS.stateUnused);
    expect(text).toContain(COUPONS_LITERALS.stateUsed);
    expect(text).toContain('Entrenamiento personal');
  });

  it('assigns a coupon to every client', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    component.onCreate();
    component.onSubmit({ kind: 'percent', value: '10', scope: 'any', target: 'all' });
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();

    expect(clientsApi.createCoupons).toHaveBeenCalledWith({
      kind: 'percent',
      value: 10,
      serviceId: undefined,
      bonoId: undefined,
      clientIds: null,
    });
    expect(toast.success).toHaveBeenCalled();
  });

  it('assigns a coupon to the selected clients', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    component.onCreate();
    component.onToggleClient('client-1', true);
    component.onToggleClient('client-2', true);
    component.onSubmit({
      kind: 'amount',
      value: '15',
      scope: 'bono',
      serviceId: 'svc-ep',
      bonoId: 'bono-ep-5',
      target: 'selected',
    });
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();

    expect(clientsApi.createCoupons).toHaveBeenCalledWith({
      kind: 'amount',
      value: 15,
      serviceId: 'svc-ep',
      bonoId: 'bono-ep-5',
      clientIds: ['client-1', 'client-2'],
    });
  });

  it('filters the client picker by name, email and phone', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    component.onCreate();
    component.onFormChange({ ...component.form(), target: 'selected' });

    component.onClientSearch('iris');
    expect(component.filteredClients().map((client) => client.id)).toEqual(['client-3']);

    component.onClientSearch('VEga@example.com');
    expect(component.filteredClients().map((client) => client.id)).toEqual(['client-3']);

    component.onClientSearch('000000002');
    expect(component.filteredClients().map((client) => client.id)).toEqual(['client-2']);

    component.onClientSearch('nadie');
    expect(component.filteredClients().length).toBe(0);
  });

  it('paginates the client picker and selects every filtered client', async () => {
    const manyClients = Array.from({ length: 10 }, (_, index) => ({
      ...MOCK_CLIENTS[0],
      id: `client-${index + 1}`,
      firstName: `Cliente ${index + 1}`,
      email: `cliente${index + 1}@example.com`,
      phone: `+340000000${index + 1}`,
    }));
    clientsApi.getClients.and.returnValue(of(manyClients));

    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    component.onCreate();
    component.onFormChange({ ...component.form(), target: 'selected' });

    expect(component.clientPageCount()).toBe(2);
    expect(component.pagedClients().length).toBe(8);
    component.onClientPage(1);
    expect(component.pagedClients().length).toBe(2);
    expect(component.pagedClients()[0].id).toBe('client-9');

    component.onToggleAllClients({ checked: true } as MatCheckboxChange);
    expect(component.selectedClientIds().length).toBe(10);

    component.onToggleClient('client-5', false);
    expect(component.selectedClientIds().length).toBe(9);
    expect(component.isClientSelected('client-5')).toBeFalse();
  });

  it('filters by state', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    expect(component.rows().length).toBe(2);
    component.onStatus('unused');
    expect(component.rows().length).toBe(1);
    expect(component.rows()[0]['clientName']).toBe('Marina Lopez');
    component.onStatus('used');
    expect(component.rows().length).toBe(1);
    expect(component.rows()[0]['clientName']).toBe('Pablo Nieto');
  });

  it('deletes an unused coupon', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/admin/cupones', CouponsComponent);

    component.onAction({ action: 'delete', item: { id: 'coupon-1' } });
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();

    expect(clientsApi.deleteCouponById).toHaveBeenCalledWith('coupon-1');
    expect(toast.success).toHaveBeenCalledWith(COUPONS_LITERALS.deleted);
  });
});
