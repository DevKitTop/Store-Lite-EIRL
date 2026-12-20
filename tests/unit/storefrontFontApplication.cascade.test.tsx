import {
  buildStorefrontThemeStyleTag,
  createStorefrontThemeFromPalette,
  STOREFRONT_FONT_OPTIONS,
} from '@/core/storefront';
import { resolveStorefrontFontFamily } from '@/core/storefront/storefrontFontRegistry';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import React from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it } from 'vitest';

const PALETTE = {
  primary: '#6366f1',
  secondary: '#a855f7',
  accent: '#ec4899',
};

const norm = (value: string) => value.replace(/\s+/g, '').replace(/["']/g, '');

function appendStyle(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  return style;
}

describe('storefront font token cascade', () => {
  it('keeps the button font cascade while Google Sans Flex axis vars are emitted', () => {
    const theme = {
      ...createStorefrontThemeFromPalette(PALETTE, { fontFamily: 'google-sans' }),
      fontAxes: { wght: 700, wdth: 120, opsz: 30, slnt: -6, rond: 25, spac: 10 },
    };
    const expected = norm(resolveStorefrontFontFamily('google-sans'));
    const themeCss = buildStorefrontThemeStyleTag(theme, 'light');
    const globalStyle = appendStyle(readFileSync('src/styles/components/buttons.css', 'utf8'));
    const themeStyle = appendStyle(themeCss);
    const portalHost = document.createElement('div');
    portalHost.dataset.testid = 'portal-host';
    document.body.appendChild(portalHost);

    try {
      expect(themeCss).toContain('--storefront-font-weight:700');
      expect(themeCss).toContain(
        "--storefront-font-variation-settings:'opsz' 30, 'ROND' 25, 'SPAC' 10",
      );
      expect(themeCss).not.toMatch(/'wght'|'wdth'/);

      const { container } = render(
        <>
          <div data-testid="storefront-scope">
            {React.createElement('md-filled-button', { 'data-testid': 'button' }, 'Comprar')}
          </div>
          {createPortal(
            React.createElement('md-filled-button', { 'data-testid': 'portal-button' }, 'Agregar'),
            portalHost,
          )}
        </>,
      );

      const button = container.querySelector<HTMLElement>('[data-testid="button"]');
      const portalButton = portalHost.querySelector<HTMLElement>('[data-testid="portal-button"]');
      expect(button).not.toBeNull();
      expect(portalButton).not.toBeNull();

      expect(
        norm(
          getComputedStyle(button!).getPropertyValue(
            '--md-sys-typescale-label-large-font-family-name',
          ),
        ),
      ).toBe(expected);
      expect(
        norm(
          getComputedStyle(portalButton!).getPropertyValue(
            '--md-sys-typescale-label-large-font-family-name',
          ),
        ),
      ).toBe(expected);
    } finally {
      themeStyle.remove();
      globalStyle.remove();
      portalHost.remove();
    }
  });

  it.each(STOREFRONT_FONT_OPTIONS)(
    'overrides the button element font token for $value in the storefront route',
    (option) => {
      const theme = createStorefrontThemeFromPalette(PALETTE, { fontFamily: option.value });
      const expected = norm(resolveStorefrontFontFamily(option.value));
      const globalButtonCss = readFileSync('src/styles/components/buttons.css', 'utf8');
      const globalStyle = appendStyle(globalButtonCss);
      const themeStyle = appendStyle(buildStorefrontThemeStyleTag(theme, 'light'));
      const portalHost = document.createElement('div');
      portalHost.dataset.testid = 'portal-host';
      document.body.appendChild(portalHost);

      try {
        const { container } = render(
          <>
            <div data-testid="storefront-scope">
              {React.createElement('md-filled-button', { 'data-testid': 'button' }, 'Comprar')}
            </div>
            {createPortal(
              React.createElement(
                'md-filled-button',
                { 'data-testid': 'portal-button' },
                'Agregar',
              ),
              portalHost,
            )}
          </>,
        );

        const button = container.querySelector<HTMLElement>('[data-testid="button"]');
        const portalButton = portalHost.querySelector<HTMLElement>('[data-testid="portal-button"]');
        expect(button).not.toBeNull();
        expect(portalButton).not.toBeNull();

        expect(
          norm(
            getComputedStyle(button!).getPropertyValue(
              '--md-sys-typescale-label-large-font-family-name',
            ),
          ),
        ).toBe(expected);
        expect(
          norm(
            getComputedStyle(portalButton!).getPropertyValue(
              '--md-sys-typescale-label-large-font-family-name',
            ),
          ),
        ).toBe(expected);
      } finally {
        themeStyle.remove();
        globalStyle.remove();
        portalHost.remove();
      }
    },
  );
});
