import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_PATHS, apiUrl } from '../core/api-url';
import { configureHttpClientTesting } from '../core/http-testing';
import { MOCK_BRANDING } from '../testing/fixtures';
import { BrandingApiService } from './branding-api.service';

describe('BrandingApiService', () => {
  let api: BrandingApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    http = configureHttpClientTesting();
    api = TestBed.inject(BrandingApiService);
  });

  afterEach(() => {
    http.verify();
  });

  it('GET /branding', async () => {
    const pending = firstValueFrom(api.getBranding());
    http.expectOne({ method: 'GET', url: apiUrl(API_PATHS.branding) }).flush(MOCK_BRANDING);
    expect(await pending).toEqual(MOCK_BRANDING);
  });

  it('PUT /branding', async () => {
    const payload = {
      studioName: 'Norte',
      slogan: 'Fuerza',
      primaryHex: '#112233',
      primaryHexDark: '#aabbcc',
      primaryContainerHex: '#ddeeff',
      primaryContainerHexDark: '#223344',
      accentHex: '#aabbcc',
      accentHexDark: '#ddeeff',
      surfaceHex: '#f5f3f0',
      surfaceHexDark: '#101010',
      colorScheme: 'dark' as const,
      headingFont: 'montserrat' as const,
      bodyFont: 'inter' as const,
    };
    const pending = firstValueFrom(api.updateBranding(payload));
    const req = http.expectOne({ method: 'PUT', url: apiUrl(API_PATHS.branding) });
    expect(req.request.body).toEqual(payload);
    req.flush({ ...MOCK_BRANDING, ...payload });
    expect((await pending).studioName).toBe('Norte');
  });

  it('PUT /branding/typography', async () => {
    const payload = { headingFont: 'playfair' as const, bodyFont: 'manrope' as const };
    const pending = firstValueFrom(api.updateTypography(payload));
    const req = http.expectOne({ method: 'PUT', url: apiUrl(API_PATHS.brandingTypography) });
    expect(req.request.body).toEqual(payload);
    req.flush({ ...MOCK_BRANDING, ...payload });
    expect((await pending).headingFont).toBe('playfair');
  });

  it('POST /branding/logo', async () => {
    const file = new File(['png'], 'logo.png', { type: 'image/png' });
    const pending = firstValueFrom(api.uploadLogo(file));
    const req = http.expectOne({ method: 'POST', url: apiUrl(API_PATHS.brandingLogo) });
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush({ ...MOCK_BRANDING, logoUrl: '/uploads/branding/logo.png' });
    expect((await pending).logoUrl).toBe('/uploads/branding/logo.png');
  });

  it('DELETE /branding/logo', async () => {
    const pending = firstValueFrom(api.deleteLogo());
    http.expectOne({ method: 'DELETE', url: apiUrl(API_PATHS.brandingLogo) }).flush(MOCK_BRANDING);
    expect((await pending).logoUrl).toBeNull();
  });

  it('POST /branding/logo-dark', async () => {
    const file = new File(['png'], 'logo-dark.png', { type: 'image/png' });
    const pending = firstValueFrom(api.uploadLogoDark(file));
    const req = http.expectOne({ method: 'POST', url: apiUrl(API_PATHS.brandingLogoDark) });
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush({ ...MOCK_BRANDING, logoDarkUrl: '/uploads/branding/logo-dark.png' });
    expect((await pending).logoDarkUrl).toBe('/uploads/branding/logo-dark.png');
  });

  it('DELETE /branding/logo-dark', async () => {
    const pending = firstValueFrom(api.deleteLogoDark());
    http.expectOne({ method: 'DELETE', url: apiUrl(API_PATHS.brandingLogoDark) }).flush(MOCK_BRANDING);
    expect((await pending).logoDarkUrl).toBeNull();
  });

  it('DELETE /branding/favicon', async () => {
    const pending = firstValueFrom(api.deleteFavicon());
    http.expectOne({ method: 'DELETE', url: apiUrl(API_PATHS.brandingFavicon) }).flush(MOCK_BRANDING);
    expect((await pending).faviconUrl).toBeNull();
  });

  it('POST /branding/favicon-dark', async () => {
    const file = new File(['png'], 'favicon-dark.png', { type: 'image/png' });
    const pending = firstValueFrom(api.uploadFaviconDark(file));
    const req = http.expectOne({ method: 'POST', url: apiUrl(API_PATHS.brandingFaviconDark) });
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush({ ...MOCK_BRANDING, faviconDarkUrl: '/uploads/branding/favicon-dark.png' });
    expect((await pending).faviconDarkUrl).toBe('/uploads/branding/favicon-dark.png');
  });

  it('DELETE /branding/favicon-dark', async () => {
    const pending = firstValueFrom(api.deleteFaviconDark());
    http
      .expectOne({ method: 'DELETE', url: apiUrl(API_PATHS.brandingFaviconDark) })
      .flush(MOCK_BRANDING);
    expect((await pending).faviconDarkUrl).toBeNull();
  });
});
