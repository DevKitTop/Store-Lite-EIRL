import { getStorefrontThemeTemplateId } from '@/core/storefront';
import { describe, expect, it } from 'vitest';

describe('storefront theme template mapping', () => {
  it('applies the minimalist theme to the balanced template', () => {
    expect(getStorefrontThemeTemplateId('balanced')).toBe('minimalist');
  });

  it('applies the catalog theme to the minimalist template', () => {
    expect(getStorefrontThemeTemplateId('minimalist')).toBe('catalog');
  });

  it('applies the balanced theme to the catalog template', () => {
    expect(getStorefrontThemeTemplateId('catalog')).toBe('balanced');
  });

  it('leaves default and absent ids unchanged', () => {
    expect(getStorefrontThemeTemplateId('default')).toBe('default');
    expect(getStorefrontThemeTemplateId(null)).toBeNull();
    expect(getStorefrontThemeTemplateId(undefined)).toBeNull();
  });
});
