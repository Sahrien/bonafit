import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { BonaDialog } from '../../components/bona-dialog/bona-dialog.service';
import { BonaFormComponent, BonaFormValue } from '../../components/bona-form/bona-form.component';
import { BonaLanguageSwitcherComponent } from '../../components/bona-language-switcher/bona-language-switcher.component';
import { BonaFieldDefinition } from '../../components/bona-field/bona-field.definition';
import { AUTH_PATHS, homeForRole } from '../../core/auth/auth.paths';
import { injectI18n } from '../../core/i18n/inject-i18n';
import { AuthApiService } from '../../services/auth-api.service';
import { BrandThemeService } from '../../core/brand-theme.service';
import {
  ForgotPasswordDialogComponent,
  ForgotPasswordDialogData,
  ForgotPasswordDialogResult,
} from './forgot-password-dialog.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [BonaFormComponent, BonaLanguageSwitcherComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly dialog = inject(BonaDialog);
  private readonly destroyRef = inject(DestroyRef);
  readonly brandTheme = inject(BrandThemeService);

  private readonly i18n = injectI18n('login');
  get literals() {
    return this.i18n();
  }
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly resetMessage = signal('');
  readonly resetError = signal('');
  readonly formValue = signal<BonaFormValue>({ email: '', password: '' });
  readonly markImage = computed(() => `url("${this.brandTheme.faviconSrc()}")`);

  readonly fields = computed<BonaFieldDefinition[]>(() => [
    {
      key: 'email',
      label: this.literals.email,
      type: 'email',
      required: true,
      autocomplete: 'username',
    },
    {
      key: 'password',
      label: this.literals.password,
      type: 'password',
      required: true,
      autocomplete: 'current-password',
    },
  ]);

  onFormChange(value: BonaFormValue): void {
    this.formValue.set(value);
  }

  onForgotPassword(): void {
    const ref = this.dialog.open<
      ForgotPasswordDialogComponent,
      ForgotPasswordDialogData,
      ForgotPasswordDialogResult | null
    >(ForgotPasswordDialogComponent, {
      data: { email: this.formValue()['email'] ?? '' },
    });
    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) {
          return;
        }
        this.resetMessage.set('');
        this.resetError.set('');
        this.auth.requestPasswordReset({ email: result.email }).subscribe({
          next: () => this.resetMessage.set(this.literals.forgotSent),
          error: () => this.resetError.set(this.literals.forgotError),
        });
      });
  }

  onSubmit(value: BonaFormValue): void {
    const email = (value['email'] ?? '').trim();
    const password = value['password'] ?? '';
    if (!email || !password) {
      this.error.set(this.literals.errorRequired);
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    this.resetMessage.set('');
    this.resetError.set('');
    this.auth.login({ email, password }).subscribe({
      next: (session) => {
        this.submitting.set(false);
        const path = session.user.mustChangePassword
          ? AUTH_PATHS.changePassword
          : homeForRole(session.user.role);
        void this.router.navigateByUrl(path);
      },
      error: () => {
        this.submitting.set(false);
        this.error.set(this.literals.invalidCredentials);
      },
    });
  }
}
