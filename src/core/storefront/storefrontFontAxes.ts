import { resolveStorefrontFontFamily, type StorefrontFontFamily } from './storefrontFontRegistry';

export const STOREFRONT_FONT_AXIS_KEYS = ['wght', 'wdth', 'opsz', 'slnt', 'rond', 'spac'] as const;

export type StorefrontFontAxisKey = (typeof STOREFRONT_FONT_AXIS_KEYS)[number];

/**
 * Variable-axis settings exposed by the shipped Google Sans Flex WOFF2.
 *
 * Values are stored in the font's OpenType axis space:
 * - wght 1..1000, wdth 25..151, opsz 1..144, slnt -10..0
 * - rond/spac map to the custom 'ROND'/'SPAC' tags (0..100)
 *
 * `opsz: null` keeps automatic optical sizing (`font-optical-sizing: auto`).
 */
export interface StorefrontFontAxes {
  wght: number;
  wdth: number;
  opsz: number | null;
  slnt: number;
  rond: number;
  spac: number;
}

export interface StorefrontFontAxisDefinition {
  key: StorefrontFontAxisKey;
  tag: 'wght' | 'wdth' | 'opsz' | 'slnt' | 'ROND' | 'SPAC';
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number | null;
  unit?: '%' | '°';
}

export const STOREFRONT_FONT_AXIS_DEFINITIONS = [
  { key: 'wght', tag: 'wght', label: 'Peso', min: 1, max: 1000, step: 1, defaultValue: 400 },
  {
    key: 'wdth',
    tag: 'wdth',
    label: 'Ancho',
    min: 25,
    max: 151,
    step: 1,
    defaultValue: 100,
    unit: '%',
  },
  {
    key: 'opsz',
    tag: 'opsz',
    label: 'Tamaño óptico',
    min: 1,
    max: 144,
    step: 1,
    defaultValue: null,
  },
  {
    key: 'slnt',
    tag: 'slnt',
    label: 'Inclinación',
    min: -10,
    max: 0,
    step: 1,
    defaultValue: 0,
    unit: '°',
  },
  { key: 'rond', tag: 'ROND', label: 'Redondez', min: 0, max: 100, step: 1, defaultValue: 0 },
  { key: 'spac', tag: 'SPAC', label: 'Espaciado', min: 0, max: 100, step: 1, defaultValue: 0 },
] as const satisfies readonly StorefrontFontAxisDefinition[];

export const DEFAULT_STOREFRONT_FONT_AXES: Readonly<StorefrontFontAxes> = Object.freeze({
  wght: 400,
  wdth: 100,
  opsz: null,
  slnt: 0,
  rond: 0,
  spac: 0,
});

export const DEFAULT_MANUAL_OPTICAL_SIZE = 14;

const FULL_AXIS_FONT_FAMILIES = new Set<StorefrontFontFamily>(['google-sans']);

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function readBoundedNumber(
  record: Record<string, unknown>,
  key: StorefrontFontAxisKey,
  min: number,
  max: number,
  fallback: number,
): number {
  const value = record[key];
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : fallback;
}

function readOpticalSize(record: Record<string, unknown>): number | null {
  const value = record.opsz;
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 144
    ? value
    : null;
}

export function createDefaultStorefrontFontAxes(): StorefrontFontAxes {
  return { ...DEFAULT_STOREFRONT_FONT_AXES };
}

/** Normalizes untrusted or legacy persisted axes, filling neutral defaults. */
export function normalizeStorefrontFontAxes(input: unknown): StorefrontFontAxes {
  const record = isRecord(input) ? input : {};
  const defaults = DEFAULT_STOREFRONT_FONT_AXES;

  return {
    wght: readBoundedNumber(record, 'wght', 1, 1000, defaults.wght),
    wdth: readBoundedNumber(record, 'wdth', 25, 151, defaults.wdth),
    opsz: readOpticalSize(record),
    slnt: readBoundedNumber(record, 'slnt', -10, 0, defaults.slnt),
    rond: readBoundedNumber(record, 'rond', 0, 100, defaults.rond),
    spac: readBoundedNumber(record, 'spac', 0, 100, defaults.spac),
  };
}

/** Only Google Sans Flex ships all six real variable axes. */
export function supportsStorefrontFontAxes(fontFamily: StorefrontFontFamily): boolean {
  return FULL_AXIS_FONT_FAMILIES.has(fontFamily);
}

function formatSlantStyle(slnt: number): string {
  return slnt === 0 ? 'normal' : `oblique ${Math.abs(slnt)}deg`;
}

function formatVariationSettings(axes: StorefrontFontAxes): string {
  const settings: string[] = [];

  if (axes.opsz !== null) settings.push(`'opsz' ${axes.opsz}`);
  if (axes.rond !== 0) settings.push(`'ROND' ${axes.rond}`);
  if (axes.spac !== 0) settings.push(`'SPAC' ${axes.spac}`);

  return settings.length > 0 ? settings.join(', ') : 'normal';
}

/**
 * Emits the CSS custom properties consumed by the public storefront shell.
 * Unsupported families return no axis tokens, keeping them neutral.
 */
export function buildStorefrontFontAxisVars(
  fontFamily: StorefrontFontFamily,
  fontAxes: unknown,
): Record<string, string> {
  if (!supportsStorefrontFontAxes(fontFamily)) return {};

  const axes = normalizeStorefrontFontAxes(fontAxes);

  return {
    '--storefront-font-weight': String(axes.wght),
    '--storefront-font-stretch': `${axes.wdth}%`,
    '--storefront-font-style': formatSlantStyle(axes.slnt),
    '--storefront-font-optical-sizing': axes.opsz === null ? 'auto' : 'none',
    '--storefront-font-variation-settings': formatVariationSettings(axes),
  };
}

export interface StorefrontFontThemeInput {
  fontFamily: StorefrontFontFamily;
  fontAxes?: unknown;
}

export interface StorefrontFontPreviewStyle {
  fontFamily: string;
  fontWeight?: number;
  fontStretch?: string;
  fontStyle?: string;
  fontOpticalSizing?: 'auto' | 'none';
  fontVariationSettings?: string;
}

/** Inline style shared by editor previews, matching the storefront emission. */
export function buildStorefrontFontPreviewStyle(
  theme: StorefrontFontThemeInput,
): StorefrontFontPreviewStyle {
  const fontFamily = resolveStorefrontFontFamily(theme.fontFamily);
  if (!supportsStorefrontFontAxes(theme.fontFamily)) return { fontFamily };

  const axes = normalizeStorefrontFontAxes(theme.fontAxes);

  return {
    fontFamily,
    fontWeight: axes.wght,
    fontStretch: `${axes.wdth}%`,
    fontStyle: formatSlantStyle(axes.slnt),
    fontOpticalSizing: axes.opsz === null ? 'auto' : 'none',
    fontVariationSettings: formatVariationSettings(axes),
  };
}
