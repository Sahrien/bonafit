import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, switchMap, take } from 'rxjs';
import { BonaFieldDefinition } from '../../../components/bona-field/bona-field.definition';
import { BonaFormComponent, BonaFormValue } from '../../../components/bona-form/bona-form.component';
import { BonaPageComponent } from '../../../components/bona-page/bona-page.component';
import { injectI18n } from '../../../core/i18n/inject-i18n';
import { ClientDto, ClientSex, ClientWriteDto } from '../../../models/client.dto';
import { AuthApiService } from '../../../services/auth-api.service';
import { ClientsApiService } from '../../../services/clients-api.service';

@Component({
  selector: 'app-portal-profile',
  standalone: true,
  imports: [BonaPageComponent, BonaFormComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  private readonly auth = inject(AuthApiService);
  private readonly clientsApi = inject(ClientsApiService);

  private readonly i18n = injectI18n('profile');
  get literals() {
    return this.i18n();
  }
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly formValue = signal<BonaFormValue>({});

  readonly fields = computed<BonaFieldDefinition[]>(() => [
    { key: 'firstName', label: this.literals.firstName, type: 'text', required: true },
    { key: 'lastName', label: this.literals.lastName, type: 'text', required: true },
    { key: 'email', label: this.literals.email, type: 'email', required: true },
    { key: 'phone', label: this.literals.phone, type: 'tel' },
    { key: 'notes', label: this.literals.notes, type: 'textarea' },
  ]);

  private clientId = '';
  private instantConfirm = false;
  private birthdate: string | null = null;
  private sex: ClientSex | null = null;

  constructor() {
    this.auth
      .getSession()
      .pipe(
        take(1),
        switchMap((session) => {
          const clientId = session?.user.clientId;
          if (!clientId) {
            this.loading.set(false);
            this.error.set(this.literals.noSession);
            return EMPTY;
          }
          this.clientId = clientId;
          return this.clientsApi.getClient(clientId);
        }),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (client) => {
          this.formValue.set(this.toFormValue(client));
          this.instantConfirm = client.instantConfirm;
          this.birthdate = client.birthdate;
          this.sex = client.sex;
          this.loading.set(false);
        },
        error: () => {
          this.error.set(this.literals.loadError);
          this.loading.set(false);
        },
      });
  }

  onSave(value: BonaFormValue): void {
    if (!this.clientId || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.feedback.set('');
    this.clientsApi.updateClient(this.clientId, this.toWriteDto(value)).subscribe({
      next: (client) => {
        this.formValue.set(this.toFormValue(client));
        this.saving.set(false);
        this.feedback.set(this.literals.saved);
      },
      error: () => {
        this.saving.set(false);
        this.feedback.set(this.literals.saveError);
      },
    });
  }

  private toFormValue(client: ClientDto): BonaFormValue {
    return {
      firstName: client.firstName,
      lastName: client.lastName,
      email: client.email,
      phone: client.phone,
      notes: client.notes,
    };
  }

  private toWriteDto(value: BonaFormValue): ClientWriteDto {
    return {
      firstName: value['firstName'] ?? '',
      lastName: value['lastName'] ?? '',
      birthdate: this.birthdate,
      sex: this.sex,
      email: value['email'] ?? '',
      phone: value['phone'] ?? '',
      notes: value['notes'] ?? '',
      instantConfirm: this.instantConfirm,
    };
  }
}
