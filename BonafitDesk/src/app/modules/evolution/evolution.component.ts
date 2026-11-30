import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { apiAssetUrl } from '../../core/brand-theme.service';
import { injectI18n } from '../../core/i18n/inject-i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { BonaButtonComponent } from '../../components/bona-button/bona-button.component';
import { BonaConfirm } from '../../components/bona-confirm/bona-confirm.service';
import { BonaFieldDefinition } from '../../components/bona-field/bona-field.definition';
import { BonaFormComponent, BonaFormValue } from '../../components/bona-form/bona-form.component';
import { BonaPageComponent } from '../../components/bona-page/bona-page.component';
import { BonaToast } from '../../components/bona-toast/bona-toast.service';
import {
  ClientEvolutionDto,
  ClientEvolutionWriteDto,
} from '../../models/client-evolution.dto';
import { EvolutionApiService } from '../../services/evolution-api.service';

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MAX_PHOTOS = 8;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const EMPTY_FORM: BonaFormValue = {
  date: '',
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
};

interface MetricItem {
  label: string;
  value: string;
}

@Component({
  selector: 'app-client-evolution',
  standalone: true,
  imports: [
    BonaPageComponent,
    BonaFormComponent,
    BonaButtonComponent,
    MatIcon,
  ],
  templateUrl: './evolution.component.html',
  styleUrl: './evolution.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvolutionComponent {
  private readonly api = inject(EvolutionApiService);
  private readonly confirm = inject(BonaConfirm);
  private readonly toast = inject(BonaToast);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(LanguageService);

  private readonly i18n = injectI18n('evolution');
  get literals() {
    return this.i18n();
  }

  readonly clientId = input.required<string>();
  readonly mode = input<'admin' | 'client'>('admin');

  readonly maxPhotos = MAX_PHOTOS;
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly formOpen = signal(false);
  readonly formValue = signal<BonaFormValue>({ ...EMPTY_FORM });
  readonly pendingFiles = signal<File[]>([]);
  readonly uploadingEntryId = signal<string | null>(null);
  private readonly entries = signal<ClientEvolutionDto[]>([]);
  readonly rows = this.entries.asReadonly();

  readonly title = computed(() =>
    this.mode() === 'client' ? this.literals.portalTitle : this.literals.title,
  );
  readonly today = this.todayIso();

  readonly fields = computed<BonaFieldDefinition[]>(() => [
    {
      key: 'date',
      label: this.literals.date,
      type: 'date',
      picker: true,
      required: true,
      maxDate: this.today,
    },
    { key: 'weightKg', label: this.literals.weightKg, type: 'number', suffix: 'kg' },
    {
      key: 'bodyFatPercent',
      label: this.literals.bodyFatPercent,
      type: 'number',
      suffix: '%',
    },
    {
      key: 'muscleMassPercent',
      label: this.literals.muscleMassPercent,
      type: 'number',
      suffix: '%',
    },
    { key: 'chestCm', label: this.literals.chestCm, type: 'number', suffix: 'cm' },
    { key: 'waistCm', label: this.literals.waistCm, type: 'number', suffix: 'cm' },
    { key: 'hipCm', label: this.literals.hipCm, type: 'number', suffix: 'cm' },
    { key: 'armCm', label: this.literals.armCm, type: 'number', suffix: 'cm' },
    { key: 'thighCm', label: this.literals.thighCm, type: 'number', suffix: 'cm' },
    { key: 'calfCm', label: this.literals.calfCm, type: 'number', suffix: 'cm' },
    { key: 'notes', label: this.literals.notes, type: 'textarea', span: 2 },
  ]);

  constructor() {
    effect(() => {
      const clientId = this.clientId();
      untracked(() => {
        if (clientId) {
          this.load(clientId);
          return;
        }
        this.entries.set([]);
        this.loading.set(false);
      });
    });
  }

  onBack(): void {
    if (this.mode() === 'admin' && this.clientId()) {
      void this.router.navigate(['/admin/clients', this.clientId()]);
    }
  }

  onOpenForm(): void {
    this.formValue.set({ ...EMPTY_FORM, date: this.today });
    this.pendingFiles.set([]);
    this.formOpen.set(true);
  }

  onCloseForm(): void {
    this.formOpen.set(false);
    this.pendingFiles.set([]);
    this.formValue.set({ ...EMPTY_FORM });
  }

  onFormChange(value: BonaFormValue): void {
    this.formValue.set(value);
  }

  onFilesSelected(event: Event): void {
    const picked = this.filesFromInput(event);
    if (!picked) {
      return;
    }
    const pending = this.pendingFiles();
    if (pending.length + picked.length > MAX_PHOTOS) {
      this.toast.error(this.literals.errorTooManyPhotos);
      return;
    }
    this.pendingFiles.set([...pending, ...picked]);
  }

  onRemovePending(index: number): void {
    this.pendingFiles.update((files) => files.filter((_, item) => item !== index));
  }

  onSubmit(value: BonaFormValue): void {
    const clientId = this.clientId();
    if (!clientId) {
      return;
    }
    const date = (value['date'] ?? '').trim();
    if (!date) {
      this.toast.error(this.literals.errorDate);
      return;
    }
    if (date > this.today) {
      this.toast.error(this.literals.errorDate);
      return;
    }
    const payload = this.toPayload(value);
    if (!payload) {
      return;
    }
    const files = this.pendingFiles();
    if (!this.hasContent(payload) && files.length === 0) {
      this.toast.error(this.literals.errorEmpty);
      return;
    }
    this.saving.set(true);
    this.api
      .createEntry(clientId, payload)
      .pipe(
        switchMap((entry) => {
          if (files.length === 0) {
            return of(entry);
          }
          return forkJoin(
            files.map((file) => this.api.uploadPhoto(clientId, entry.id, file)),
          ).pipe(map((results) => results[results.length - 1] ?? entry));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (entry) => {
          this.saving.set(false);
          this.entries.update((rows) => this.sortRows([entry, ...rows.filter((row) => row.id !== entry.id)]));
          this.onCloseForm();
          this.toast.success(this.literals.saved);
        },
        error: () => {
          this.saving.set(false);
          this.toast.error(this.literals.errorSave);
          this.load(clientId);
        },
      });
  }

  onDelete(entry: ClientEvolutionDto): void {
    this.confirm
      .open({
        title: this.literals.confirmDeleteTitle,
        message: this.literals.confirmDeleteMessage,
        confirmLabel: this.literals.delete,
      })
      .subscribe((ok) => {
        if (!ok) {
          return;
        }
        this.api
          .deleteEntry(entry.clientId, entry.id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.entries.update((rows) => rows.filter((row) => row.id !== entry.id));
              this.toast.success(this.literals.deleted);
            },
            error: () => this.toast.error(this.literals.errorSave),
          });
      });
  }

  onAddPhotos(event: Event, entry: ClientEvolutionDto): void {
    const files = this.filesFromInput(event);
    if (!files || files.length === 0) {
      return;
    }
    if (entry.photos.length + files.length > MAX_PHOTOS) {
      this.toast.error(this.literals.errorTooManyPhotos);
      return;
    }
    this.uploadingEntryId.set(entry.id);
    forkJoin(files.map((file) => this.api.uploadPhoto(entry.clientId, entry.id, file)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (results) => {
          const updated = results[results.length - 1] ?? entry;
          this.entries.update((rows) =>
            rows.map((row) => (row.id === updated.id ? updated : row)),
          );
          this.uploadingEntryId.set(null);
          this.toast.success(this.literals.saved);
        },
        error: () => {
          this.uploadingEntryId.set(null);
          this.toast.error(this.literals.errorSave);
        },
      });
  }

  onDeletePhoto(entry: ClientEvolutionDto, photoId: string): void {
    this.confirm
      .open({
        title: this.literals.confirmDeletePhotoTitle,
        message: this.literals.confirmDeletePhotoMessage,
        confirmLabel: this.literals.delete,
      })
      .subscribe((ok) => {
        if (!ok) {
          return;
        }
        this.api
          .deletePhoto(entry.clientId, entry.id, photoId)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (updated) => {
              this.entries.update((rows) =>
                rows.map((row) => (row.id === updated.id ? updated : row)),
              );
              this.toast.success(this.literals.photoDeleted);
            },
            error: () => this.toast.error(this.literals.errorSave),
          });
      });
  }

  photoHref(url: string): string {
    return apiAssetUrl(url) ?? url;
  }

  formatDate(date: string): string {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString(this.language.locale(), {
      timeZone: 'Europe/Madrid',
      dateStyle: 'long',
    });
  }

  metricItems(entry: ClientEvolutionDto): MetricItem[] {
    const metrics: Array<[string, number | null, string]> = [
      [this.literals.weightKg, entry.weightKg, 'kg'],
      [this.literals.bodyFatPercent, entry.bodyFatPercent, '%'],
      [this.literals.muscleMassPercent, entry.muscleMassPercent, '%'],
      [this.literals.chestCm, entry.chestCm, 'cm'],
      [this.literals.waistCm, entry.waistCm, 'cm'],
      [this.literals.hipCm, entry.hipCm, 'cm'],
      [this.literals.armCm, entry.armCm, 'cm'],
      [this.literals.thighCm, entry.thighCm, 'cm'],
      [this.literals.calfCm, entry.calfCm, 'cm'],
    ];
    return metrics
      .filter(([, value]) => value !== null)
      .map(([label, value, unit]) => ({
        label,
        value: `${this.formatNumber(value as number)} ${unit}`,
      }));
  }

  private load(clientId: string): void {
    this.loading.set(true);
    this.api
      .getEntries(clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.entries.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.toast.error(this.literals.errorLoad);
        },
      });
  }

  private filesFromInput(event: Event): File[] | null {
    const input = event.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    for (const file of picked) {
      if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
        this.toast.error(this.literals.errorFileType);
        return null;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        this.toast.error(this.literals.errorFileSize);
        return null;
      }
    }
    return picked;
  }

  private toPayload(value: BonaFormValue): ClientEvolutionWriteDto | null {
    const weightKg = this.metric(value['weightKg'], 500);
    const bodyFatPercent = this.metric(value['bodyFatPercent'], 100);
    const muscleMassPercent = this.metric(value['muscleMassPercent'], 100);
    const chestCm = this.metric(value['chestCm'], 300);
    const waistCm = this.metric(value['waistCm'], 300);
    const hipCm = this.metric(value['hipCm'], 300);
    const armCm = this.metric(value['armCm'], 300);
    const thighCm = this.metric(value['thighCm'], 300);
    const calfCm = this.metric(value['calfCm'], 300);
    const values = [
      weightKg,
      bodyFatPercent,
      muscleMassPercent,
      chestCm,
      waistCm,
      hipCm,
      armCm,
      thighCm,
      calfCm,
    ];
    if (values.some((item) => item === undefined)) {
      this.toast.error(this.literals.errorValue);
      return null;
    }
    return {
      date: (value['date'] ?? '').trim(),
      weightKg: weightKg ?? null,
      bodyFatPercent: bodyFatPercent ?? null,
      muscleMassPercent: muscleMassPercent ?? null,
      chestCm: chestCm ?? null,
      waistCm: waistCm ?? null,
      hipCm: hipCm ?? null,
      armCm: armCm ?? null,
      thighCm: thighCm ?? null,
      calfCm: calfCm ?? null,
      notes: (value['notes'] ?? '').trim(),
    };
  }

  private metric(value: string | undefined, max: number): number | null | undefined {
    const text = (value ?? '').trim().replace(',', '.');
    if (!text) {
      return null;
    }
    const number = Number(text);
    if (!Number.isFinite(number) || number <= 0 || number > max) {
      return undefined;
    }
    return number;
  }

  private hasContent(payload: ClientEvolutionWriteDto): boolean {
    return (
      payload.weightKg !== null ||
      payload.bodyFatPercent !== null ||
      payload.muscleMassPercent !== null ||
      payload.chestCm !== null ||
      payload.waistCm !== null ||
      payload.hipCm !== null ||
      payload.armCm !== null ||
      payload.thighCm !== null ||
      payload.calfCm !== null ||
      payload.notes.length > 0
    );
  }

  private sortRows(rows: ClientEvolutionDto[]): ClientEvolutionDto[] {
    return [...rows].sort((left, right) => {
      const byDate = right.date.localeCompare(left.date);
      return byDate !== 0 ? byDate : right.createdAt.localeCompare(left.createdAt);
    });
  }

  private formatNumber(value: number): string {
    return value.toLocaleString(this.language.locale(), { maximumFractionDigits: 2 });
  }

  private todayIso(): string {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
