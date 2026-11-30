import { Injectable, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { BrandingDto, ColorScheme, DEFAULT_BRANDING } from '../models/branding.dto';
import { BrandingApiService } from '../services/branding-api.service';
import { brandFontStack } from './font-catalog';
import { contrastOn } from './brand-contrast';

const BRANDING_CACHE_KEY = 'bona.branding';
const SCHEME_OVERRIDE_KEY = 'bona.colorScheme';

@Injectable({ providedIn: 'root' })
export class BrandThemeService {
  private readonly api = inject(BrandingApiService);
  private readonly title = inject(Title);

  private readonly brandingState = signal<BrandingDto>(readCachedBranding());
  private readonly schemeOverride = signal<ColorScheme | null>(readSchemeOverride());
  private readonly systemDark = signal(prefersDark());

  readonly branding = this.brandingState.asReadonly();
  readonly studioName = computed(() => this.brandingState().studioName);
  readonly slogan = computed(() => this.brandingState().slogan);
  readonly logoHref = computed(() =>
    apiAssetUrl(logoForScheme(this.brandingState(), this.resolvedScheme())),
  );
  readonly faviconHref = computed(() =>
    apiAssetUrl(faviconForScheme(this.brandingState(), this.resolvedScheme())),
  );
  readonly markHref = computed(() => this.faviconHref());
  readonly faviconSrc = computed(() => this.faviconHref() ?? 'favicon.ico');
  readonly preferredScheme = computed(
    () => this.schemeOverride() ?? this.brandingState().colorScheme,
  );
  readonly resolvedScheme = computed(() =>
    resolveScheme(this.preferredScheme(), this.systemDark()),
  );
  readonly schemeToggleLabel = computed(() => this.preferredScheme());

  constructor() {
    this.paint(this.brandingState());
    if (typeof window !== 'undefined') {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
        this.systemDark.set(event.matches);
        if (this.preferredScheme() === 'system') {
          this.paint(this.brandingState());
        }
      });
    }
  }

  load(): Promise<void> {
    return firstValueFrom(this.api.getBranding())
      .then((row) => {
        this.apply(row);
      })
      .catch(() => undefined);
  }

  apply(row: BrandingDto): void {
    this.brandingState.set(row);
    writeCachedBranding(row);
    this.paint(row);
  }

  cycleColorScheme(): void {
    const order: ColorScheme[] = ['light', 'dark', 'system'];
    const current = this.preferredScheme();
    const next = order[(order.indexOf(current) + 1) % order.length];
    this.schemeOverride.set(next);
    writeSchemeOverride(next);
    this.paint(this.brandingState());
  }

  private paint(row: BrandingDto): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    const scheme = this.resolvedScheme();
    const colors = paletteForScheme(row, scheme);
    const primary = colors.primary;
    const primaryContainer = colors.primaryContainer;
    const accent = colors.accent;
    const onPrimary = contrastOn(primary);
    const onPrimaryContainer = contrastOn(primaryContainer);
    const onAccent = contrastOn(accent);
    const surfaces = surfacePalette(colors.surface);

    root.style.setProperty('--bona-font-body', brandFontStack(row.bodyFont));
    root.style.setProperty('--bona-font-heading', brandFontStack(row.headingFont));
    root.style.setProperty('--bona-font-family', brandFontStack(row.bodyFont));
    root.style.setProperty('--bona-color-primary', primary);
    root.style.setProperty('--bona-color-primary-contrast', onPrimary);
    root.style.setProperty('--bona-color-primary-container', primaryContainer);
    root.style.setProperty('--bona-color-on-primary-container', onPrimaryContainer);
    root.style.setProperty('--bona-color-rail', primary);
    root.style.setProperty('--bona-color-accent', accent);
    root.style.setProperty('--bona-color-accent-contrast', onAccent);
    root.style.setProperty('--mat-sys-primary', primary);
    root.style.setProperty('--mat-sys-on-primary', onPrimary);
    root.style.setProperty('--mat-sys-primary-container', primaryContainer);
    root.style.setProperty('--mat-sys-on-primary-container', onPrimaryContainer);
    root.style.setProperty('--mat-sys-secondary-container', primaryContainer);
    root.style.setProperty('--mat-sys-on-secondary-container', onPrimaryContainer);
    root.style.setProperty('--mat-sys-tertiary', accent);
    root.style.setProperty('--mat-sys-on-tertiary', onAccent);
    root.style.setProperty(
      '--mat-sys-tertiary-container',
      `color-mix(in srgb, ${accent} 20%, ${surfaces.surface})`,
    );
    root.style.setProperty('--mat-sys-on-tertiary-container', surfaces.on);
    root.style.setProperty('--mat-sys-surface', surfaces.surface);
    root.style.setProperty('--mat-sys-surface-container-lowest', surfaces.lowest);
    root.style.setProperty('--mat-sys-surface-container-low', surfaces.low);
    root.style.setProperty('--mat-sys-surface-container', surfaces.container);
    root.style.setProperty('--mat-sys-surface-container-high', surfaces.high);
    root.style.setProperty('--mat-sys-surface-container-highest', surfaces.highest);
    root.style.setProperty('--mat-sys-surface-variant', surfaces.variant);
    root.style.setProperty('--mat-sys-on-surface', surfaces.on);
    root.style.setProperty('--mat-sys-on-surface-variant', surfaces.onVariant);
    root.style.setProperty('--mat-sys-outline', surfaces.outline);
    root.style.setProperty('--mat-sys-outline-variant', surfaces.outlineVariant);
    root.style.colorScheme = scheme;
    root.dataset['bonaScheme'] = scheme;

    this.title.setTitle(row.studioName);
    setFavicon(apiAssetUrl(faviconForScheme(row, scheme)));
  }
}

function logoForScheme(row: BrandingDto, scheme: 'light' | 'dark'): string | null {
  return scheme === 'dark' ? row.logoDarkUrl ?? row.logoUrl : row.logoUrl;
}

function faviconForScheme(row: BrandingDto, scheme: 'light' | 'dark'): string | null {
  return scheme === 'dark' ? row.faviconDarkUrl ?? row.faviconUrl : row.faviconUrl;
}

function paletteForScheme(row: BrandingDto, scheme: 'light' | 'dark') {
  if (scheme === 'dark') {
    return {
      primary: row.primaryHexDark || row.primaryHex,
      primaryContainer:
        row.primaryContainerHexDark || row.primaryContainerHex || row.primaryHex,
      accent: row.accentHexDark || row.accentHex,
      surface: row.surfaceHexDark || '#1c1917',
    };
  }
  return {
    primary: row.primaryHex,
    primaryContainer: row.primaryContainerHex || row.primaryHex,
    accent: row.accentHex,
    surface: row.surfaceHex,
  };
}

function surfacePalette(hex: string) {
  const dark = contrastOn(hex) === '#ffffff';
  const on = dark ? '#f4f4f5' : contrastOn(hex);
  return {
    surface: hex,
    lowest: dark
      ? `color-mix(in srgb, ${hex} 80%, #000000)`
      : `color-mix(in srgb, ${hex} 55%, #ffffff)`,
    low: `color-mix(in srgb, ${hex} 94%, ${on})`,
    container: `color-mix(in srgb, ${hex} 90%, ${on})`,
    high: `color-mix(in srgb, ${hex} 86%, ${on})`,
    highest: `color-mix(in srgb, ${hex} 82%, ${on})`,
    variant: `color-mix(in srgb, ${hex} 76%, ${on})`,
    on,
    onVariant: `color-mix(in srgb, ${on} 72%, ${hex})`,
    outline: `color-mix(in srgb, ${on} 55%, ${hex})`,
    outlineVariant: `color-mix(in srgb, ${on} 24%, ${hex})`,
  };
}

export function apiAssetUrl(path: string | null | undefined): string | null {
  if (!path) {
    return null;
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const base = environment.apiUrl.replace(/\/+$/, '');
  const relative = path.startsWith('/') ? path : `/${path}`;
  return `${base}${relative}`;
}

function prefersDark(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

function resolveScheme(scheme: ColorScheme, systemDark: boolean): 'light' | 'dark' {
  return scheme === 'system' ? (systemDark ? 'dark' : 'light') : scheme;
}

function readCachedBranding(): BrandingDto {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_BRANDING;
  }
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) {
      return DEFAULT_BRANDING;
    }
    return { ...DEFAULT_BRANDING, ...(JSON.parse(raw) as BrandingDto) };
  } catch {
    return DEFAULT_BRANDING;
  }
}

function writeCachedBranding(row: BrandingDto): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(row));
}

function readSchemeOverride(): ColorScheme | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  const value = localStorage.getItem(SCHEME_OVERRIDE_KEY);
  return value === 'light' || value === 'dark' || value === 'system' ? value : null;
}

function writeSchemeOverride(scheme: ColorScheme): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  localStorage.setItem(SCHEME_OVERRIDE_KEY, scheme);
}

function setFavicon(href: string | null): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href ?? 'favicon.ico';
}
