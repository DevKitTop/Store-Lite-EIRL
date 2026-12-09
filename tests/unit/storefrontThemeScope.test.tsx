import { StorefrontThemeScope } from '@/app/[slug]/(app)/components/StorefrontThemeScope';
import { STOREFRONT_TEMPLATE_PREFERENCES_KEY } from '@/core/storefront/storefrontTemplateCatalog';
import {
  STOREFRONT_THEME_PREFERENCES_KEY,
  createDefaultStorefrontTheme,
} from '@/core/storefront/storefrontTheme';
import { viewerSchemeCookieName } from '@/core/storefront/viewerScheme';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFindFirst, mockCookies } = vi.hoisted(() => ({
  mockFindFirst: vi.fn(),
  mockCookies: vi.fn(),
}));

vi.mock('@/core/database/client', () => ({
  db: { query: { businessSettings: { findFirst: mockFindFirst } } },
}));

vi.mock('next/headers', () => ({ cookies: mockCookies }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/demo-store',
  useSearchParams: () => new URLSearchParams(),
}));

const __dirname = dirname(fileURLToPath(import.meta.url));
const layoutPath = join(__dirname, '..', '..', 'app', '[slug]', '(app)', 'layout.tsx');
const scopePath = join(
  __dirname,
  '..',
  '..',
  'app',
  '[slug]',
  '(app)',
  'components',
  'StorefrontThemeScope.tsx',
);
const homePagePath = join(__dirname, '..', '..', 'app', '[slug]', '(app)', '(home)', 'page.tsx');

function themeFixture() {
  const base = createDefaultStorefrontTheme();
  return {
    ...base,
    light: {
      ...base.light,
      palette: { ...base.light.palette, primary: '#111111' },
    },
    dark: {
      ...base.dark,
      palette: { ...base.dark.palette, primary: '#222222' },
    },
  };
}

function child() {
  return createElement('div', { 'data-testid': 'scope-child' }, 'scoped');
}

beforeEach(() => {
  mockFindFirst.mockReset();
  mockCookies.mockReset();
  mockCookies.mockResolvedValue({
    get: (name: string) =>
      name === viewerSchemeCookieName('demo-store') ? { name, value: 'light' } : undefined,
  });
  mockFindFirst.mockResolvedValue({
    preferences: { [STOREFRONT_THEME_PREFERENCES_KEY]: themeFixture() },
    themeMode: 'dark',
  });
});

describe('StorefrontThemeScope', () => {
  it('reads settings once and scopes the cookie-selected theme on the shell', async () => {
    const markup = renderToStaticMarkup(
      await StorefrontThemeScope({
        businessId: 'business-1',
        slug: 'demo-store',
        children: child(),
      }),
    );

    expect(mockFindFirst).toHaveBeenCalledTimes(1);
    expect(markup).toContain('data-testid="scope-child"');
    expect(markup).toContain('data-storefront-theme');
    expect(markup).toContain('--md-sys-color-primary:#111111');
    expect(markup).not.toContain('--md-sys-color-primary:#222222');
    expect(markup).not.toMatch(/<style\b/);
  });

  it('inherits platform tokens when the store has no custom theme', async () => {
    mockFindFirst.mockResolvedValue({
      preferences: { locale: 'es' },
      themeMode: 'dark',
    });

    const markup = renderToStaticMarkup(
      await StorefrontThemeScope({
        businessId: 'business-1',
        slug: 'demo-store',
        children: child(),
      }),
    );

    expect(mockFindFirst).toHaveBeenCalledTimes(1);
    expect(markup).toContain('data-testid="scope-child"');
    expect(markup).toContain('data-storefront-theme');
    expect(markup).not.toContain('--md-sys-color-primary');
    expect(markup).not.toContain('--storefront-font-family');
    expect(markup).not.toMatch(/data-storefront-theme=""[^>]*\sstyle=/);
    expect(markup).not.toMatch(/<style\b/);
  });

  it('applies the persisted template preset even without a saved theme', async () => {
    mockFindFirst.mockResolvedValue({
      preferences: { [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: 'catalog' },
      themeMode: 'light',
    });

    const markup = renderToStaticMarkup(
      await StorefrontThemeScope({
        businessId: 'business-1',
        slug: 'demo-store',
        children: child(),
      }),
    );

    expect(markup).toContain('--md-sys-color-primary:#7c3aed');
  });

  it('keeps the saved theme when a template preset is persisted', async () => {
    mockFindFirst.mockResolvedValue({
      preferences: {
        [STOREFRONT_THEME_PREFERENCES_KEY]: themeFixture(),
        [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: 'catalog',
      },
      themeMode: 'light',
    });

    const markup = renderToStaticMarkup(
      await StorefrontThemeScope({
        businessId: 'business-1',
        slug: 'demo-store',
        children: child(),
      }),
    );

    expect(markup).toContain('--md-sys-color-primary:#111111');
    expect(markup).not.toContain('--md-sys-color-primary:#7c3aed');
  });

  it('wraps public storefront pages in the theme scope', () => {
    const publicLayout = readFileSync(
      join(__dirname, '..', '..', 'app', '[slug]', '(public)', 'layout.tsx'),
      'utf-8',
    );

    expect(publicLayout).toMatch(/<StorefrontThemeScope/);
    expect(publicLayout).toMatch(/businessId=\{business\.id\}/);
    expect(publicLayout).toMatch(/slug=\{slug\}/);
  });

  it('injects once from the layout instead of the home page', () => {
    const layout = readFileSync(layoutPath, 'utf-8');
    const scope = readFileSync(scopePath, 'utf-8');
    const homePage = readFileSync(homePagePath, 'utf-8');

    expect(layout).toMatch(/<StorefrontThemeScope/);
    expect(layout).toMatch(/isAdminView=\{isAdminView\}/);
    expect(scope).toMatch(/isAdminView=\{isAdminView\}/);
    expect(homePage).not.toMatch(/buildStorefrontThemeStyleTag/);
    expect(homePage).not.toMatch(/<style\b/);
  });
});
