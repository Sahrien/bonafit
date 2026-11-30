import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ClientEvolutionDto } from '../../models/client-evolution.dto';
import { EvolutionApiService } from '../../services/evolution-api.service';
import { BonaToast } from '../../components/bona-toast/bona-toast.service';
import { provideBonaFeedbackTesting } from '../../testing/bona-feedback';
import { provideDeskTranslate } from '../../core/i18n/provide-desk-translate';
import { EvolutionComponent } from './evolution.component';
import { EVOLUTION_LITERALS } from './evolution.literals';

const ENTRY: ClientEvolutionDto = {
  id: 'evo-1',
  clientId: 'client-1',
  date: '2026-09-15',
  weightKg: 61.5,
  bodyFatPercent: 24,
  muscleMassPercent: 38,
  chestCm: null,
  waistCm: 70,
  hipCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  notes: 'Primera medición',
  photos: [],
  createdAt: '2026-09-15T10:00:00.000Z',
  updatedAt: '2026-09-15T10:00:00.000Z',
};

describe('EvolutionComponent', () => {
  let api: jasmine.SpyObj<EvolutionApiService>;
  let fixture: ComponentFixture<EvolutionComponent>;
  let component: EvolutionComponent;
  let toast: jasmine.SpyObj<BonaToast>;

  async function create(mode: 'admin' | 'client' = 'admin'): Promise<void> {
    fixture = TestBed.createComponent(EvolutionComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('clientId', 'client-1');
    fixture.componentRef.setInput('mode', mode);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    const feedback = provideBonaFeedbackTesting();
    toast = feedback.toast;
    api = jasmine.createSpyObj('EvolutionApiService', [
      'getEntries',
      'createEntry',
      'updateEntry',
      'deleteEntry',
      'uploadPhoto',
      'deletePhoto',
    ]);
    api.getEntries.and.returnValue(of([ENTRY]));
    api.createEntry.and.returnValue(of({ ...ENTRY, id: 'evo-2' }));
    api.uploadPhoto.and.returnValue(of({ ...ENTRY, id: 'evo-2' }));
    api.deleteEntry.and.returnValue(of(void 0));
    api.deletePhoto.and.returnValue(of({ ...ENTRY, photos: [] }));

    await TestBed.configureTestingModule({
      imports: [EvolutionComponent],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideDeskTranslate(),
        provideRouter([]),
        { provide: EvolutionApiService, useValue: api },
        ...feedback.providers,
      ],
    }).compileComponents();
  });

  it('loads and renders the measurements of the client', async () => {
    await create();

    expect(api.getEntries).toHaveBeenCalledWith('client-1');
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain(EVOLUTION_LITERALS.title);
    expect(text).toContain(EVOLUTION_LITERALS.weightKg);
    expect(text).toContain('61,5 kg');
    expect(text).toContain('Primera medición');
  });

  it('uses the portal title in client mode', async () => {
    await create('client');

    expect(fixture.nativeElement.textContent).toContain(EVOLUTION_LITERALS.portalTitle);
    expect(fixture.nativeElement.textContent).not.toContain(EVOLUTION_LITERALS.back);
  });

  it('creates a measurement and toasts', async () => {
    await create();
    component.onOpenForm();
    fixture.detectChanges();

    component.onSubmit({
      date: '2026-10-01',
      weightKg: '60,4',
      bodyFatPercent: '23',
      muscleMassPercent: '',
      chestCm: '',
      waistCm: '',
      hipCm: '',
      armCm: '',
      thighCm: '',
      calfCm: '',
      notes: 'Octubre',
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const payload = api.createEntry.calls.mostRecent().args[1];
    expect(payload.weightKg).toBe(60.4);
    expect(payload.bodyFatPercent).toBe(23);
    expect(payload.date).toBe('2026-10-01');
    expect(toast.success).toHaveBeenCalledWith(EVOLUTION_LITERALS.saved);
  });

  it('rejects a future date', async () => {
    await create();
    component.onSubmit({
      date: '2999-01-01',
      weightKg: '60',
      bodyFatPercent: '',
      muscleMassPercent: '',
      chestCm: '',
      waistCm: '',
      hipCm: '',
      armCm: '',
      thighCm: '',
      calfCm: '',
      notes: '',
    });

    expect(api.createEntry).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(EVOLUTION_LITERALS.errorDate);
  });

  it('rejects an empty measurement', async () => {
    await create();
    component.onSubmit({
      date: '2026-10-01',
      weightKg: '',
      bodyFatPercent: '',
      muscleMassPercent: '',
      chestCm: '',
      waistCm: '',
      hipCm: '',
      armCm: '',
      thighCm: '',
      calfCm: '',
      notes: '',
    });

    expect(api.createEntry).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(EVOLUTION_LITERALS.errorEmpty);
  });

  it('queues photos and uploads them after creating the entry', async () => {
    await create();
    const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
    component.onFilesSelected({
      target: { files: [file], value: '' },
    } as unknown as Event);
    component.onSubmit({
      date: '2026-10-01',
      weightKg: '60',
      bodyFatPercent: '',
      muscleMassPercent: '',
      chestCm: '',
      waistCm: '',
      hipCm: '',
      armCm: '',
      thighCm: '',
      calfCm: '',
      notes: '',
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.uploadPhoto).toHaveBeenCalledWith('client-1', 'evo-2', file);
  });

  it('rejects an unsupported photo type', async () => {
    await create();
    const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
    component.onFilesSelected({
      target: { files: [file], value: '' },
    } as unknown as Event);

    expect(component.pendingFiles()).toEqual([]);
    expect(toast.error).toHaveBeenCalledWith(EVOLUTION_LITERALS.errorFileType);
  });

  it('deletes a measurement after confirming', async () => {
    await create();
    component.onDelete(ENTRY);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.deleteEntry).toHaveBeenCalledWith('client-1', 'evo-1');
    expect(fixture.nativeElement.textContent).not.toContain('Primera medición');
  });
});
