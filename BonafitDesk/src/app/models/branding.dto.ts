import { BrandFontId } from '../core/font-catalog';

export type ColorScheme = 'light' | 'dark' | 'system';

export interface BrandingDto {
  id: string;
  studioName: string;
  slogan: string;
  primaryHex: string;
  primaryHexDark: string;
  primaryContainerHex: string;
  primaryContainerHexDark: string;
  accentHex: string;
  accentHexDark: string;
  surfaceHex: string;
  surfaceHexDark: string;
  colorScheme: ColorScheme;
  headingFont: BrandFontId;
  bodyFont: BrandFontId;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  faviconDarkUrl: string | null;
  updatedAt: string;
}

export type BrandingWriteDto = Pick<
  BrandingDto,
  | 'studioName'
  | 'slogan'
  | 'primaryHex'
  | 'primaryHexDark'
  | 'primaryContainerHex'
  | 'primaryContainerHexDark'
  | 'accentHex'
  | 'accentHexDark'
  | 'surfaceHex'
  | 'surfaceHexDark'
  | 'colorScheme'
  | 'headingFont'
  | 'bodyFont'
>;

export type BrandingTypographyDto = Pick<BrandingDto, 'headingFont' | 'bodyFont'>;

export const DEFAULT_BRANDING: BrandingDto = {
  id: 'branding',
  studioName: 'Bonafit',
  slogan: 'Wellness & Longevity',
  primaryHex: '#0f766e',
  primaryHexDark: '#5eead4',
  primaryContainerHex: '#c2d7d3',
  primaryContainerHexDark: '#134e4a',
  accentHex: '#c2410c',
  accentHexDark: '#fb923c',
  surfaceHex: '#f5f3f0',
  surfaceHexDark: '#1c1917',
  colorScheme: 'light',
  headingFont: 'inter',
  bodyFont: 'inter',
  logoUrl: null,
  logoDarkUrl: null,
  faviconUrl: null,
  faviconDarkUrl: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
};
