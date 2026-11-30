import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BonaDialog } from '../../components/bona-dialog/bona-dialog.service';
import { AUTH_PATHS } from '../../core/auth/auth.paths';
import { LanguageService } from '../../core/i18n/language.service';
import { provideDeskTranslate } from '../../core/i18n/provide-desk-translate';
import { BrandThemeService, apiAssetUrl } from '../../core/brand-theme.service';
import { LOGIN_LITERALS } from '../../i18n/es';
import { AuthApiService } from '../../services/auth-api.service';
import { MOCK_ACCOUNTS, MOCK_BRANDING, createMockSession } from '../../testing/fixtures';
import { ForgotPasswordDialogComponent } from './forgot-password-dialog.component';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let auth: jasmine.SpyObj<AuthApiService>;
  let dialog: jasmine.SpyObj<BonaDialog>;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    auth = jasmine.createSpyObj('AuthApiService', ['login', 'requestPasswordReset']);
    dialog = jasmine.createSpyObj<BonaDialog>('BonaDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => of(null) } as never);
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideDeskTranslate(),
        provideRouter([]),
        { provide: AuthApiService, useValue: auth },
        { provide: BonaDialog, useValue: dialog },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl');
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('submits email and password typed in the fields', () => {
    const session = createMockSession(MOCK_ACCOUNTS[0]);
    auth.login.and.returnValue(of(session));

    const email = fixture.nativeElement.querySelector('[data-field-key="email"]') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('[data-field-key="password"]') as HTMLInputElement;
    email.value = 'lucia@bonafit.com';
    password.value = 'ChangeMe123!';

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(auth.login).toHaveBeenCalledWith({
      email: 'lucia@bonafit.com',
      password: 'ChangeMe123!',
    });
  });

  it('logs in with email and password and goes to the admin home', () => {
    const session = createMockSession(MOCK_ACCOUNTS[0]);
    auth.login.and.returnValue(of(session));

    fixture.componentInstance.onSubmit({
      email: 'lucia@bonafit.com',
      password: 'ChangeMe123!',
    });
    fixture.detectChanges();

    expect(auth.login).toHaveBeenCalledWith({
      email: 'lucia@bonafit.com',
      password: 'ChangeMe123!',
    });
    expect(router.navigateByUrl).toHaveBeenCalledWith(AUTH_PATHS.adminHome);
  });

  it('does not revert the language chosen on the login screen', () => {
    const language = TestBed.inject(LanguageService);
    language.setLanguage('en', false);
    const session = createMockSession({ ...MOCK_ACCOUNTS[0], language: 'es' });
    auth.login.and.returnValue(of(session));

    fixture.componentInstance.onSubmit({
      email: 'lucia@bonafit.com',
      password: 'ChangeMe123!',
    });
    fixture.detectChanges();

    expect(language.language()).toBe('en');
  });

  it('sends users who must change password to that screen', () => {
    const session = createMockSession({ ...MOCK_ACCOUNTS[2], mustChangePassword: true });
    auth.login.and.returnValue(of(session));

    fixture.componentInstance.onSubmit({
      email: 'marina.lopez@example.com',
      password: 'temp-pass',
    });

    expect(router.navigateByUrl).toHaveBeenCalledWith(AUTH_PATHS.changePassword);
  });

  it('shows an error on invalid credentials', () => {
    auth.login.and.returnValue(throwError(() => new Error('unauthorized')));
    fixture.componentInstance.onSubmit({
      email: 'lucia@bonafit.com',
      password: 'wrong',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(LOGIN_LITERALS.invalidCredentials);
  });

  it('shows the forgot password action and requests a reset', () => {
    dialog.open.and.returnValue({
      afterClosed: () => of({ email: 'lucia@bonafit.com' }),
    } as never);
    auth.requestPasswordReset.and.returnValue(of({ ok: true }));
    fixture.componentInstance.formValue.set({ email: 'lucia@bonafit.com', password: '' });

    fixture.componentInstance.onForgotPassword();
    fixture.detectChanges();

    expect(dialog.open.calls.mostRecent().args[0]).toBe(ForgotPasswordDialogComponent);
    const config = dialog.open.calls.mostRecent().args[1] as { data?: { email?: string } };
    expect(config.data?.email).toBe('lucia@bonafit.com');
    expect(auth.requestPasswordReset).toHaveBeenCalledWith({ email: 'lucia@bonafit.com' });
    expect(fixture.nativeElement.textContent).toContain(LOGIN_LITERALS.forgotSent);
  });

  it('shows an error when the reset request fails', () => {
    dialog.open.and.returnValue({
      afterClosed: () => of({ email: 'lucia@bonafit.com' }),
    } as never);
    auth.requestPasswordReset.and.returnValue(throwError(() => new Error('offline')));

    fixture.componentInstance.onForgotPassword();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(LOGIN_LITERALS.forgotError);
  });

  it('shows the brand tagline above the sign-in title', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text.indexOf(LOGIN_LITERALS.slogan)).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(LOGIN_LITERALS.slogan)).toBeLessThan(text.indexOf(LOGIN_LITERALS.title));
  });

  it('replaces the name and slogan with the logo when one is configured', () => {
    TestBed.inject(BrandThemeService).apply({
      ...MOCK_BRANDING,
      logoUrl: '/uploads/branding/logo-day.svg',
    });
    fixture.detectChanges();

    const intro = fixture.nativeElement.querySelector('.login__intro') as HTMLElement;
    const logo = intro.querySelector('.login__logo') as HTMLImageElement;

    expect(logo).toBeTruthy();
    expect(logo.getAttribute('src')).toBe(apiAssetUrl('/uploads/branding/logo-day.svg'));
    expect(logo.getAttribute('alt')).toBe(MOCK_BRANDING.studioName);
    expect(intro.querySelector('.login__slogan')).toBeNull();
    expect(intro.querySelector('.login__brand')).toBeNull();
  });

  it('paints the studio favicon as the background watermark', () => {
    TestBed.inject(BrandThemeService).apply({
      ...MOCK_BRANDING,
      faviconUrl: '/uploads/branding/favicon.png',
    });
    fixture.detectChanges();

    const mark = fixture.nativeElement.querySelector('.login__mark') as HTMLElement;

    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.style.getPropertyValue('--login-mark')).toBe(
      `url("${apiAssetUrl('/uploads/branding/favicon.png')}")`,
    );
  });
});
