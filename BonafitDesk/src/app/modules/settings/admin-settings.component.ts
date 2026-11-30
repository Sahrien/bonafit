import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Observable, concat, forkJoin, last } from 'rxjs';
import { BonaButtonComponent } from '../../components/bona-button/bona-button.component';
import { BonaConfirm } from '../../components/bona-confirm/bona-confirm.service';
import { BonaFieldDefinition } from '../../components/bona-field/bona-field.definition';
import { BonaFontPickerComponent } from '../../components/bona-font-picker/bona-font-picker.component';
import { BonaFormComponent, BonaFormValue } from '../../components/bona-form/bona-form.component';
import { BonaLanguageSwitcherComponent } from '../../components/bona-language-switcher/bona-language-switcher.component';
import { BonaPageComponent } from '../../components/bona-page/bona-page.component';
import { BonaTabsComponent } from '../../components/bona-tabs/bona-tabs.component';
import { BonaToast } from '../../components/bona-toast/bona-toast.service';
import { BrandThemeService, apiAssetUrl } from '../../core/brand-theme.service';
import { contrastOn } from '../../core/brand-contrast';
import { BRAND_FONTS, brandFontStack, isBrandFontId } from '../../core/font-catalog';
import { injectAuthSession } from '../../core/auth/inject-auth-session';
import { injectI18n } from '../../core/i18n/inject-i18n';
import {
  BrandingDto,
  BrandingTypographyDto,
  BrandingWriteDto,
  ColorScheme,
} from '../../models/branding.dto';
import { CalendarApiService } from '../../services/calendar-api.service';
import { BrandingApiService } from '../../services/branding-api.service';
import { PasswordChangeFormComponent } from './password-change-form.component';

const HEX = /^#[0-9A-Fa-f]{6}$/;

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [
    BonaPageComponent,
    BonaFormComponent,
    BonaFontPickerComponent,
    BonaButtonComponent,
    PasswordChangeFormComponent,
    BonaLanguageSwitcherComponent,
    BonaTabsComponent,
    MatIconButton,
    MatIcon,
  ],
  templateUrl: './admin-settings.component.html',
  styleUrl: './admin-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class AdminSettingsComponent {
  private readonly calendarApi = inject(CalendarApiService);
  private readonly brandingApi = inject(BrandingApiService);
  readonly brandTheme = inject(BrandThemeService);
  private readonly toast = inject(BonaToast);
  private readonly confirm = inject(BonaConfirm);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authSession = injectAuthSession();

  private readonly i18n = injectI18n('settings');
  get literals() {
    return this.i18n();
  }
  readonly loading = signal(true);
  readonly userName = this.authSession.userName;
  readonly userEmail = this.authSession.userEmail;
  readonly bookingForm = signal<BonaFormValue>({
    nextDayCutoffTime: '18:00',
    defaultLocation: '',
  });
  readonly brandForm = signal<BonaFormValue>({
    studioName: '',
    slogan: '',
    colorScheme: 'light',
  });
  readonly brandFonts = BRAND_FONTS;
  readonly typographyForm = signal<BonaFormValue>({
    headingFont: 'inter',
    bodyFont: 'inter',
  });
  readonly primaryHex = signal('#0f766e');
  readonly primaryHexDark = signal('#5eead4');
  readonly primaryContainerHex = signal('#c2d7d3');
  readonly primaryContainerHexDark = signal('#134e4a');
  readonly accentHex = signal('#c2410c');
  readonly accentHexDark = signal('#fb923c');
  readonly surfaceHex = signal('#f5f3f0');
  readonly surfaceHexDark = signal('#1c1917');
  readonly activeThemeTab = signal<'light' | 'dark'>('light');
  readonly themeTabs = computed(() => [
    { id: 'light', label: this.literals.lightTheme },
    { id: 'dark', label: this.literals.darkTheme },
  ]);
  private readonly savedLogoHref = signal<string | null>(null);
  private readonly savedLogoDarkHref = signal<string | null>(null);
  private readonly savedFaviconHref = signal<string | null>(null);
  private readonly savedFaviconDarkHref = signal<string | null>(null);
  private readonly pendingLogoFile = signal<File | null>(null);
  private readonly pendingLogoUrl = signal<string | null>(null);
  private readonly pendingLogoRemove = signal(false);
  private readonly pendingLogoDarkFile = signal<File | null>(null);
  private readonly pendingLogoDarkUrl = signal<string | null>(null);
  private readonly pendingLogoDarkRemove = signal(false);
  private readonly pendingFaviconFile = signal<File | null>(null);
  private readonly pendingFaviconUrl = signal<string | null>(null);
  private readonly pendingFaviconRemove = signal(false);
  private readonly pendingFaviconDarkFile = signal<File | null>(null);
  private readonly pendingFaviconDarkUrl = signal<string | null>(null);
  private readonly pendingFaviconDarkRemove = signal(false);
  readonly logoHref = computed(() => {
    const pending = this.pendingLogoUrl();
    if (pending) {
      return pending;
    }
    return this.pendingLogoRemove() ? null : this.savedLogoHref();
  });
  readonly logoDarkHref = computed(() => {
    const pending = this.pendingLogoDarkUrl();
    if (pending) {
      return pending;
    }
    return this.pendingLogoDarkRemove() ? null : this.savedLogoDarkHref();
  });
  readonly faviconHref = computed(() => {
    const pending = this.pendingFaviconUrl();
    if (pending) {
      return pending;
    }
    return this.pendingFaviconRemove() ? null : this.savedFaviconHref();
  });
  readonly faviconDarkHref = computed(() => {
    const pending = this.pendingFaviconDarkUrl();
    if (pending) {
      return pending;
    }
    return this.pendingFaviconDarkRemove() ? null : this.savedFaviconDarkHref();
  });
  private readonly brandSnapshot = signal('');
  readonly brandFingerprint = computed(() =>
    JSON.stringify({
      studioName: (this.brandForm()['studioName'] ?? '').trim(),
      slogan: (this.brandForm()['slogan'] ?? '').trim(),
      colorScheme: this.brandForm()['colorScheme'] ?? 'light',
      primaryHex: this.primaryHex().trim().toLowerCase(),
      primaryHexDark: this.primaryHexDark().trim().toLowerCase(),
      primaryContainerHex: this.primaryContainerHex().trim().toLowerCase(),
      primaryContainerHexDark: this.primaryContainerHexDark().trim().toLowerCase(),
      accentHex: this.accentHex().trim().toLowerCase(),
      accentHexDark: this.accentHexDark().trim().toLowerCase(),
      surfaceHex: this.surfaceHex().trim().toLowerCase(),
      surfaceHexDark: this.surfaceHexDark().trim().toLowerCase(),
      logo: this.assetToken(this.pendingLogoFile(), this.pendingLogoRemove()),
      logoDark: this.assetToken(this.pendingLogoDarkFile(), this.pendingLogoDarkRemove()),
      favicon: this.assetToken(this.pendingFaviconFile(), this.pendingFaviconRemove()),
      faviconDark: this.assetToken(
        this.pendingFaviconDarkFile(),
        this.pendingFaviconDarkRemove(),
      ),
    }),
  );
  readonly brandDirty = computed(() => this.brandFingerprint() !== this.brandSnapshot());
  private readonly typographySnapshot = signal('');
  readonly typographyFingerprint = computed(() =>
    JSON.stringify({
      headingFont: this.typographyForm()['headingFont'] ?? 'inter',
      bodyFont: this.typographyForm()['bodyFont'] ?? 'inter',
    }),
  );
  readonly typographyDirty = computed(
    () => this.typographyFingerprint() !== this.typographySnapshot(),
  );
  readonly headingFontStack = computed(() => brandFontStack(this.typographyForm()['headingFont']));
  readonly bodyFontStack = computed(() => brandFontStack(this.typographyForm()['bodyFont']));
  readonly previewDark = computed(() => this.activeThemeTab() === 'dark');
  readonly previewPrimary = computed(() =>
    this.pickerHex(this.previewDark() ? this.primaryHexDark() : this.primaryHex()),
  );
  readonly previewPrimaryContainer = computed(() =>
    this.pickerHex(
      this.previewDark() ? this.primaryContainerHexDark() : this.primaryContainerHex(),
    ),
  );
  readonly previewOnPrimaryContainer = computed(() =>
    contrastOn(this.previewPrimaryContainer()),
  );
  readonly previewAccent = computed(() =>
    this.pickerHex(this.previewDark() ? this.accentHexDark() : this.accentHex()),
  );
  readonly previewOnAccent = computed(() => contrastOn(this.previewAccent()));

  readonly bookingFields = computed<BonaFieldDefinition[]>(() => [
    { key: 'nextDayCutoffTime', label: this.literals.cutoffTime, type: 'time', required: true },
    { key: 'defaultLocation', label: this.literals.defaultLocation, type: 'text', required: true },
  ]);

  readonly brandFields = computed<BonaFieldDefinition[]>(() => [
    { key: 'studioName', label: this.literals.studioName, type: 'text', required: true },
    { key: 'slogan', label: this.literals.slogan, type: 'text' },
    {
      key: 'colorScheme',
      label: this.literals.colorScheme,
      type: 'select',
      options: [
        { value: 'light', label: this.literals.colorSchemeLight },
        { value: 'dark', label: this.literals.colorSchemeDark },
        { value: 'system', label: this.literals.colorSchemeSystem },
      ],
    },
  ]);

  constructor() {
    this.destroyRef.onDestroy(() => this.revokePendingUrls());
    forkJoin({
      booking: this.calendarApi.getBookingSettings(),
      branding: this.brandingApi.getBranding(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ booking, branding }) => {
          this.bookingForm.set({
            nextDayCutoffTime: booking.nextDayCutoffTime,
            defaultLocation: booking.defaultLocation,
          });
          this.applyBrandFields(branding);
          this.brandTheme.apply(branding);
          this.captureBrandSnapshot();
          this.captureTypographySnapshot();
          this.loading.set(false);
        },
        error: () => {
          this.toast.error(this.literals.errorLoad);
          this.loading.set(false);
        },
      });
  }

  onBookingChange(value: BonaFormValue): void {
    this.bookingForm.set(value);
  }

  onBrandChange(value: BonaFormValue): void {
    this.brandForm.set(value);
  }

  onThemeTabChange(id: string): void {
    if (id === 'light' || id === 'dark') {
      this.activeThemeTab.set(id);
    }
  }

  onHeadingFontChange(font: string): void {
    this.typographyForm.update((value) => ({ ...value, headingFont: font }));
  }

  onBodyFontChange(font: string): void {
    this.typographyForm.update((value) => ({ ...value, bodyFont: font }));
  }

  onPrimaryColor(event: Event): void {
    this.primaryHex.set((event.target as HTMLInputElement).value);
  }

  onPrimaryContainerColor(event: Event): void {
    this.primaryContainerHex.set((event.target as HTMLInputElement).value);
  }

  onAccentColor(event: Event): void {
    this.accentHex.set((event.target as HTMLInputElement).value);
  }

  onSurfaceColor(event: Event): void {
    this.surfaceHex.set((event.target as HTMLInputElement).value);
  }

  onPrimaryHex(event: Event): void {
    this.primaryHex.set((event.target as HTMLInputElement).value);
  }

  onPrimaryContainerHex(event: Event): void {
    this.primaryContainerHex.set((event.target as HTMLInputElement).value);
  }

  onAccentHex(event: Event): void {
    this.accentHex.set((event.target as HTMLInputElement).value);
  }

  onSurfaceHex(event: Event): void {
    this.surfaceHex.set((event.target as HTMLInputElement).value);
  }

  onPrimaryDarkColor(event: Event): void {
    this.primaryHexDark.set((event.target as HTMLInputElement).value);
  }

  onPrimaryContainerDarkColor(event: Event): void {
    this.primaryContainerHexDark.set((event.target as HTMLInputElement).value);
  }

  onAccentDarkColor(event: Event): void {
    this.accentHexDark.set((event.target as HTMLInputElement).value);
  }

  onSurfaceDarkColor(event: Event): void {
    this.surfaceHexDark.set((event.target as HTMLInputElement).value);
  }

  onPrimaryDarkHex(event: Event): void {
    this.primaryHexDark.set((event.target as HTMLInputElement).value);
  }

  onPrimaryContainerDarkHex(event: Event): void {
    this.primaryContainerHexDark.set((event.target as HTMLInputElement).value);
  }

  onAccentDarkHex(event: Event): void {
    this.accentHexDark.set((event.target as HTMLInputElement).value);
  }

  onSurfaceDarkHex(event: Event): void {
    this.surfaceHexDark.set((event.target as HTMLInputElement).value);
  }

  pickerHex(value: string): string {
    return this.normalizeHex(value) ?? '#000000';
  }

  hexInvalid(value: string): boolean {
    return value.trim().length > 0 && !this.normalizeHex(value);
  }

  onSaveBooking(value: BonaFormValue): void {
    const nextDayCutoffTime = (value['nextDayCutoffTime'] ?? '').trim();
    const defaultLocation = (value['defaultLocation'] ?? '').trim();
    if (!nextDayCutoffTime || !defaultLocation) {
      this.toast.error(this.literals.errorRequired);
      return;
    }
    this.calendarApi
      .updateBookingSettings({ nextDayCutoffTime, defaultLocation })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (booking) => {
          this.bookingForm.set({
            nextDayCutoffTime: booking.nextDayCutoffTime,
            defaultLocation: booking.defaultLocation,
          });
          this.toast.success(this.literals.saved);
        },
        error: () => this.toast.error(this.literals.errorSave),
      });
  }

  onSaveBrand(value: BonaFormValue): void {
    const payload = this.brandPayload(value);
    if (!payload) {
      return;
    }
    concat(...this.brandSaveOps(payload))
      .pipe(last(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (branding) => {
          this.applyBrandFields(branding);
          this.clearPendingAssets();
          this.brandTheme.apply(branding);
          this.captureBrandSnapshot();
          this.captureTypographySnapshot();
          this.toast.success(this.literals.saved);
        },
        error: () => this.toast.error(this.literals.errorSave),
      });
  }

  onSaveTypography(value: BonaFormValue): void {
    const headingFont = String(value['headingFont'] ?? '');
    const bodyFont = String(value['bodyFont'] ?? '');
    if (!isBrandFontId(headingFont) || !isBrandFontId(bodyFont)) {
      this.toast.error(this.literals.errorFont);
      return;
    }
    const payload: BrandingTypographyDto = { headingFont, bodyFont };
    this.brandingApi
      .updateTypography(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (branding) => {
          this.applyTypographyFields(branding);
          this.brandTheme.apply(branding);
          this.captureTypographySnapshot();
          this.toast.success(this.literals.saved);
        },
        error: () => this.toast.error(this.literals.errorSave),
      });
  }

  onLogoSelected(event: Event): void {
    this.stageAsset(event, 'logo');
  }

  onRemoveLogo(): void {
    this.stageRemove('logo');
  }

  onLogoDarkSelected(event: Event): void {
    this.stageAsset(event, 'logoDark');
  }

  onRemoveLogoDark(): void {
    this.stageRemove('logoDark');
  }

  onFaviconSelected(event: Event): void {
    this.stageAsset(event, 'favicon');
  }

  onRemoveFavicon(): void {
    this.stageRemove('favicon');
  }

  onFaviconDarkSelected(event: Event): void {
    this.stageAsset(event, 'faviconDark');
  }

  onRemoveFaviconDark(): void {
    this.stageRemove('faviconDark');
  }

  onPasswordSaved(): void {
    this.toast.success(this.literals.passwordSaved);
  }

  confirmLeaveIfDirty(): boolean | Observable<boolean> {
    if (!this.brandDirty() && !this.typographyDirty()) {
      return true;
    }
    return this.confirm.open({
      title: this.literals.confirmLeaveTitle,
      message: this.literals.confirmLeaveMessage,
      confirmLabel: this.literals.confirmLeaveConfirm,
    });
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.brandDirty() && !this.typographyDirty()) {
      return;
    }
    event.preventDefault();
    event.returnValue = true;
  }

  private brandSaveOps(payload: BrandingWriteDto): Array<Observable<BrandingDto>> {
    const ops: Array<Observable<BrandingDto>> = [this.brandingApi.updateBranding(payload)];
    const logoFile = this.pendingLogoFile();
    if (logoFile) {
      ops.push(this.brandingApi.uploadLogo(logoFile));
    } else if (this.pendingLogoRemove()) {
      ops.push(this.brandingApi.deleteLogo());
    }
    const logoDarkFile = this.pendingLogoDarkFile();
    if (logoDarkFile) {
      ops.push(this.brandingApi.uploadLogoDark(logoDarkFile));
    } else if (this.pendingLogoDarkRemove()) {
      ops.push(this.brandingApi.deleteLogoDark());
    }
    const faviconFile = this.pendingFaviconFile();
    if (faviconFile) {
      ops.push(this.brandingApi.uploadFavicon(faviconFile));
    } else if (this.pendingFaviconRemove()) {
      ops.push(this.brandingApi.deleteFavicon());
    }
    const faviconDarkFile = this.pendingFaviconDarkFile();
    if (faviconDarkFile) {
      ops.push(this.brandingApi.uploadFaviconDark(faviconDarkFile));
    } else if (this.pendingFaviconDarkRemove()) {
      ops.push(this.brandingApi.deleteFaviconDark());
    }
    return ops;
  }

  private brandPayload(value: BonaFormValue): BrandingWriteDto | null {
    const studioName = (value['studioName'] ?? '').trim();
    const slogan = (value['slogan'] ?? '').trim();
    const colorScheme = (value['colorScheme'] ?? 'light') as ColorScheme;
    const primaryHex = this.normalizeHex(this.primaryHex());
    const primaryHexDark = this.normalizeHex(this.primaryHexDark());
    const primaryContainerHex = this.normalizeHex(this.primaryContainerHex());
    const primaryContainerHexDark = this.normalizeHex(this.primaryContainerHexDark());
    const accentHex = this.normalizeHex(this.accentHex());
    const accentHexDark = this.normalizeHex(this.accentHexDark());
    const surfaceHex = this.normalizeHex(this.surfaceHex());
    const surfaceHexDark = this.normalizeHex(this.surfaceHexDark());
    const headingFont = String(this.typographyForm()['headingFont'] ?? '');
    const bodyFont = String(this.typographyForm()['bodyFont'] ?? '');
    if (!headingFont || !bodyFont || !isBrandFontId(headingFont) || !isBrandFontId(bodyFont)) {
      this.toast.error(this.literals.errorFont);
      return null;
    }
    if (
      !studioName ||
      !primaryHex ||
      !primaryHexDark ||
      !primaryContainerHex ||
      !primaryContainerHexDark ||
      !accentHex ||
      !accentHexDark ||
      !surfaceHex ||
      !surfaceHexDark
    ) {
      this.toast.error(!studioName ? this.literals.errorRequired : this.literals.errorColor);
      return null;
    }
    return {
      studioName,
      slogan,
      primaryHex,
      primaryHexDark,
      primaryContainerHex,
      primaryContainerHexDark,
      accentHex,
      accentHexDark,
      surfaceHex,
      surfaceHexDark,
      colorScheme,
      headingFont,
      bodyFont,
    };
  }

  private applyBrandFields(branding: BrandingDto): void {
    this.brandForm.set({
      studioName: branding.studioName,
      slogan: branding.slogan,
      colorScheme: branding.colorScheme,
    });
    this.primaryHex.set(branding.primaryHex);
    this.primaryHexDark.set(branding.primaryHexDark || branding.primaryHex);
    this.primaryContainerHex.set(branding.primaryContainerHex || branding.primaryHex);
    this.primaryContainerHexDark.set(
      branding.primaryContainerHexDark ||
        branding.primaryContainerHex ||
        branding.primaryHexDark ||
        branding.primaryHex,
    );
    this.accentHex.set(branding.accentHex);
    this.accentHexDark.set(branding.accentHexDark || branding.accentHex);
    this.surfaceHex.set(branding.surfaceHex);
    this.surfaceHexDark.set(branding.surfaceHexDark || '#1c1917');
    this.savedLogoHref.set(apiAssetUrl(branding.logoUrl));
    this.savedLogoDarkHref.set(apiAssetUrl(branding.logoDarkUrl));
    this.savedFaviconHref.set(apiAssetUrl(branding.faviconUrl));
    this.savedFaviconDarkHref.set(apiAssetUrl(branding.faviconDarkUrl));
    this.applyTypographyFields(branding);
  }

  private applyTypographyFields(branding: BrandingDto): void {
    this.typographyForm.set({
      headingFont: branding.headingFont,
      bodyFont: branding.bodyFont,
    });
  }

  private captureBrandSnapshot(): void {
    this.brandSnapshot.set(this.brandFingerprint());
  }

  private captureTypographySnapshot(): void {
    this.typographySnapshot.set(this.typographyFingerprint());
  }

  private normalizeHex(value: string): string | null {
    const hex = value.trim();
    return HEX.test(hex) ? hex.toLowerCase() : null;
  }

  private assetToken(file: File | null, remove: boolean): string {
    if (file) {
      return `file:${file.name}:${file.size}:${file.lastModified}`;
    }
    return remove ? 'remove' : 'keep';
  }

  private stageAsset(event: Event, kind: 'logo' | 'logoDark' | 'favicon' | 'faviconDark'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (kind === 'logo') {
      this.revokeUrl(this.pendingLogoUrl());
      this.pendingLogoFile.set(file);
      this.pendingLogoUrl.set(URL.createObjectURL(file));
      this.pendingLogoRemove.set(false);
      return;
    }
    if (kind === 'logoDark') {
      this.revokeUrl(this.pendingLogoDarkUrl());
      this.pendingLogoDarkFile.set(file);
      this.pendingLogoDarkUrl.set(URL.createObjectURL(file));
      this.pendingLogoDarkRemove.set(false);
      return;
    }
    if (kind === 'faviconDark') {
      this.revokeUrl(this.pendingFaviconDarkUrl());
      this.pendingFaviconDarkFile.set(file);
      this.pendingFaviconDarkUrl.set(URL.createObjectURL(file));
      this.pendingFaviconDarkRemove.set(false);
      return;
    }
    this.revokeUrl(this.pendingFaviconUrl());
    this.pendingFaviconFile.set(file);
    this.pendingFaviconUrl.set(URL.createObjectURL(file));
    this.pendingFaviconRemove.set(false);
  }

  private stageRemove(kind: 'logo' | 'logoDark' | 'favicon' | 'faviconDark'): void {
    if (kind === 'logo') {
      if (this.pendingLogoFile() || this.pendingLogoUrl()) {
        this.revokeUrl(this.pendingLogoUrl());
        this.pendingLogoFile.set(null);
        this.pendingLogoUrl.set(null);
        return;
      }
      if (this.savedLogoHref()) {
        this.pendingLogoRemove.set(true);
      }
      return;
    }
    if (kind === 'logoDark') {
      if (this.pendingLogoDarkFile() || this.pendingLogoDarkUrl()) {
        this.revokeUrl(this.pendingLogoDarkUrl());
        this.pendingLogoDarkFile.set(null);
        this.pendingLogoDarkUrl.set(null);
        return;
      }
      if (this.savedLogoDarkHref()) {
        this.pendingLogoDarkRemove.set(true);
      }
      return;
    }
    if (kind === 'faviconDark') {
      if (this.pendingFaviconDarkFile() || this.pendingFaviconDarkUrl()) {
        this.revokeUrl(this.pendingFaviconDarkUrl());
        this.pendingFaviconDarkFile.set(null);
        this.pendingFaviconDarkUrl.set(null);
        return;
      }
      if (this.savedFaviconDarkHref()) {
        this.pendingFaviconDarkRemove.set(true);
      }
      return;
    }
    if (this.pendingFaviconFile() || this.pendingFaviconUrl()) {
      this.revokeUrl(this.pendingFaviconUrl());
      this.pendingFaviconFile.set(null);
      this.pendingFaviconUrl.set(null);
      return;
    }
    if (this.savedFaviconHref()) {
      this.pendingFaviconRemove.set(true);
    }
  }

  private clearPendingAssets(): void {
    this.revokePendingUrls();
    this.pendingLogoFile.set(null);
    this.pendingLogoUrl.set(null);
    this.pendingLogoRemove.set(false);
    this.pendingLogoDarkFile.set(null);
    this.pendingLogoDarkUrl.set(null);
    this.pendingLogoDarkRemove.set(false);
    this.pendingFaviconFile.set(null);
    this.pendingFaviconUrl.set(null);
    this.pendingFaviconRemove.set(false);
    this.pendingFaviconDarkFile.set(null);
    this.pendingFaviconDarkUrl.set(null);
    this.pendingFaviconDarkRemove.set(false);
  }

  private revokePendingUrls(): void {
    this.revokeUrl(this.pendingLogoUrl());
    this.revokeUrl(this.pendingLogoDarkUrl());
    this.revokeUrl(this.pendingFaviconUrl());
    this.revokeUrl(this.pendingFaviconDarkUrl());
  }

  private revokeUrl(href: string | null): void {
    if (href?.startsWith('blob:')) {
      URL.revokeObjectURL(href);
    }
  }
}
