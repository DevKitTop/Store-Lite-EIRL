import { getStorefrontPageTemplateId } from '@/core/storefront';
import { describe, expect, it } from 'vitest';

describe('storefront page template mapping', () => {
  it('renders the balanced page for the minimalist template id', () => {
    expect(getStorefrontPageTemplateId('minimalist')).toBe('balanced');
  });

  it('renders the minimalist page for the catalog template id', () => {
    expect(getStorefrontPageTemplateId('catalog')).toBe('minimalist');
  });

  it('renders the catalog page for the balanced template id', () => {
    expect(getStorefrontPageTemplateId('balanced')).toBe('catalog');
  });

  it('leaves default and absent ids unchanged', () => {
    expect(getStorefrontPageTemplateId('default')).toBe('default');
    expect(getStorefrontPageTemplateId(null)).toBeNull();
    expect(getStorefrontPageTemplateId(undefined)).toBeNull();
  });
});
