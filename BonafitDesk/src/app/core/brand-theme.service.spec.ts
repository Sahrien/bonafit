import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { MOCK_BRANDING } from '../testing/fixtures';
import { BrandingApiService } from '../services/branding-api.service';
import { BrandThemeService, apiAssetUrl } from './brand-theme.service';

describe('BrandThemeService', () => {
  let api: jasmine.SpyObj<BrandingApiService>;

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj('BrandingApiService', ['getBranding']);
    api.getBranding.and.returnValue(
      of({ ...MOCK_BRANDING, studioName: 'Norte', primaryHex: '#112233' }),
    );
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), { provide: BrandingApiService, useValue: api }],
    });
  });

  afterEach(() => {
    localStorage.clear();
    const style = document.documentElement.style;
    for (const property of [
      '--bona-color-primary',
      '--bona-color-primary-container',
      '--bona-color-on-primary-container',
      '--mat-sys-primary-container',
      '--mat-sys-on-primary-container',
      '--mat-sys-secondary-container',
      '--mat-sys-tertiary',
      '--mat-sys-surface',
      '--mat-sys-surface-container-lowest',
      '--mat-sys-surface-container',
      '--mat-sys-on-surface',
      '--mat-sys-on-surface-variant',
      '--bona-font-heading',
      '--bona-font-body',
      '--bona-font-family',
    ]) {
      style.removeProperty(property);
    }
    style.colorScheme = '';
  });

  it('applies studio colors and document title', async () => {
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();
    expect(document.documentElement.style.getPropertyValue('--bona-color-primary').trim()).toBe(
      '#112233',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Norte');
    expect(theme.studioName()).toBe('Norte');
  });

  it('applies the primary container and surface colors with readable contrast', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        primaryHex: '#112233',
        primaryContainerHex: '#ddeeff',
        surfaceHex: '#faf7f2',
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    const style = document.documentElement.style;
    expect(style.getPropertyValue('--mat-sys-primary-container').trim()).toBe('#ddeeff');
    expect(style.getPropertyValue('--mat-sys-on-primary-container').trim()).toBe('#1c1917');
    expect(style.getPropertyValue('--bona-color-primary-container').trim()).toBe('#ddeeff');
    expect(style.getPropertyValue('--mat-sys-surface').trim()).toBe('#faf7f2');
    expect(style.getPropertyValue('--mat-sys-surface-container-lowest').trim()).toContain(
      'color-mix',
    );
    expect(style.getPropertyValue('--mat-sys-on-surface').trim()).toBe('#1c1917');
  });

  it('applies the dark palette when the resolved scheme is dark', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        colorScheme: 'dark',
        primaryHex: '#112233',
        primaryHexDark: '#445566',
        primaryContainerHexDark: '#ddeeff',
        accentHexDark: '#ff8800',
        surfaceHexDark: '#101010',
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    const style = document.documentElement.style;
    expect(style.getPropertyValue('--mat-sys-primary').trim()).toBe('#445566');
    expect(style.getPropertyValue('--mat-sys-primary-container').trim()).toBe('#ddeeff');
    expect(style.getPropertyValue('--mat-sys-secondary-container').trim()).toBe('#ddeeff');
    expect(style.getPropertyValue('--mat-sys-tertiary').trim()).toBe('#ff8800');
    expect(style.getPropertyValue('--mat-sys-surface').trim()).toBe('#101010');
    expect(style.getPropertyValue('--mat-sys-on-surface').trim()).toBe('#f4f4f5');
  });

  it('applies the selected heading and body fonts', async () => {
    api.getBranding.and.returnValue(
      of({ ...MOCK_BRANDING, headingFont: 'playfair', bodyFont: 'manrope' }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    const root = document.documentElement.style;
    expect(root.getPropertyValue('--bona-font-heading')).toContain('Playfair Display');
    expect(root.getPropertyValue('--bona-font-body')).toContain('Manrope');
    expect(root.getPropertyValue('--bona-font-family')).toContain('Manrope');
  });

  it('exposes the uploaded favicon as the header mark', async () => {
    api.getBranding.and.returnValue(
      of({ ...MOCK_BRANDING, faviconUrl: '/uploads/branding/favicon.svg' }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    expect(theme.markHref()).toBe(apiAssetUrl('/uploads/branding/favicon.svg'));
  });

  it('uses the night favicon in dark mode', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        colorScheme: 'dark',
        faviconUrl: '/uploads/branding/favicon-day.svg',
        faviconDarkUrl: '/uploads/branding/favicon-night.svg',
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    expect(theme.faviconHref()).toBe(apiAssetUrl('/uploads/branding/favicon-night.svg'));
    expect(theme.markHref()).toBe(apiAssetUrl('/uploads/branding/favicon-night.svg'));
  });

  it('falls back to the day favicon in dark mode when there is no night favicon', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        colorScheme: 'dark',
        faviconUrl: '/uploads/branding/favicon-day.svg',
        faviconDarkUrl: null,
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    expect(theme.faviconHref()).toBe(apiAssetUrl('/uploads/branding/favicon-day.svg'));
  });

  it('uses the night logo in dark mode', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        colorScheme: 'dark',
        logoUrl: '/uploads/branding/logo-day.svg',
        logoDarkUrl: '/uploads/branding/logo-night.svg',
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    expect(theme.logoHref()).toBe(apiAssetUrl('/uploads/branding/logo-night.svg'));
  });

  it('falls back to the day logo when there is no night logo', async () => {
    api.getBranding.and.returnValue(
      of({
        ...MOCK_BRANDING,
        colorScheme: 'dark',
        logoUrl: '/uploads/branding/logo-day.svg',
        logoDarkUrl: null,
      }),
    );
    const theme = TestBed.inject(BrandThemeService);
    await theme.load();

    expect(theme.logoHref()).toBe(apiAssetUrl('/uploads/branding/logo-day.svg'));
  });
});
