import { StorefrontThemeShell } from '@/app/[slug]/(app)/components/StorefrontThemeShell';
import { createDefaultStorefrontTheme, type StorefrontTemplateId } from '@/core/storefront';
import type * as ThemeVarsModule from '@/core/storefront/buildStorefrontThemeVars';
import { CartProvider } from '@/features/storage/context/CartContext';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUsePathname, mockUseSearchParams, mockBuildStorefrontThemeVars } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(),
  mockUseSearchParams: vi.fn(),
  mockBuildStorefrontThemeVars: vi.fn(),
}));

vi.mock('@/core/storefront/buildStorefrontThemeVars', async (importOriginal) => {
  const actual = (await importOriginal()) as ThemeVarsModule;
  return {
    ...actual,
    buildStorefrontThemeVars: (...args: Parameters<typeof actual.buildStorefrontThemeVars>) => {
      mockBuildStorefrontThemeVars(...args);
      return actual.buildStorefrontThemeVars(...args);
    },
  };
});
vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
  useSearchParams: () => mockUseSearchParams(),
}));
vi.mock('next/dynamic', () => ({
  default: () =>
    function EditorStub({ disabled }: { disabled?: boolean }) {
      return (
        <button
          aria-label="Personalizar tienda"
          disabled={disabled}
          data-disabled={disabled ? '' : undefined}
        />
      );
    },
}));

function renderShell(
  pathname: string,
  canCustomizeStorefront: boolean,
  options: {
    isAdminView?: boolean;
    hasSavedTheme?: boolean;
    persistedTemplateId?: StorefrontTemplateId;
    searchParams?: string;
    storefrontTheme?: ReturnType<typeof createDefaultStorefrontTheme>;
  } = {},
) {
  const {
    isAdminView = false,
    hasSavedTheme = true,
    persistedTemplateId,
    searchParams = '',
    storefrontTheme,
  } = options;
  mockUsePathname.mockReturnValue(pathname);
  mockUseSearchParams.mockReturnValue(new URLSearchParams(searchParams));
  return render(
    <CartProvider businessSlug="demo-store">
      <StorefrontThemeShell
        businessId="business-1"
        slug="demo-store"
        storefrontTheme={
          storefrontTheme ?? (hasSavedTheme ? createDefaultStorefrontTheme() : undefined)
        }
        persistedTemplateId={persistedTemplateId}
        defaultScheme="light"
        canCustomizeStorefront={canCustomizeStorefront}
        isAdminView={isAdminView}
      >
        <div data-testid="storefront-child">Storefront</div>
      </StorefrontThemeShell>
    </CartProvider>,
  );
}

beforeEach(() => {
  document.cookie = 'storefront-theme-demo-store=; Max-Age=0; path=/';
  mockBuildStorefrontThemeVars.mockClear();
});

describe('StorefrontThemeShell', () => {
  it('does not build vars or emit a style attribute without a saved theme', () => {
    const { container } = renderShell('/demo-store', true, { hasSavedTheme: false });

    expect(container.querySelector('[data-storefront-theme]')?.getAttribute('style')).toBeNull();
    expect(mockBuildStorefrontThemeVars).not.toHaveBeenCalled();
  });

  it('syncs light and dark classes on the storefront shell even without a saved theme', () => {
    const { container } = renderShell('/demo-store', false, { hasSavedTheme: false });
    const shell = container.querySelector('[data-storefront-theme]');

    expect(shell).toHaveClass('light');
    expect(shell?.getAttribute('style')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));

    expect(shell).toHaveClass('dark');
    expect(shell).not.toHaveClass('light');
    expect(shell?.getAttribute('style')).toBeNull();
  });

  it('hides the editor FAB from customers on the public home route', () => {
    renderShell('/demo-store', false);

    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Personalizar tienda' })).toBeNull();
  });

  it('hides customer floating actions from sellers but keeps the editor FAB', () => {
    const { container } = renderShell('/demo-store', true, { isAdminView: true });

    expect(screen.queryByRole('button', { name: 'Cambiar a modo oscuro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambiar a modo claro' })).toBeNull();
    expect(container.querySelector('[data-floating-cart]')).toBeNull();
    expect(container.querySelector('[data-customer-floating-actions]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Personalizar tienda' })).not.toBeDisabled();
  });

  it('hides the editor FAB while previewing a template to confirm', () => {
    renderShell('/demo-store', true, { searchParams: 'previewTheme=balanced' });

    expect(screen.queryByRole('button', { name: 'Personalizar tienda' })).toBeNull();
  });

  it('keeps the editor FAB enabled while a persisted template is active', () => {
    renderShell('/demo-store', true, { persistedTemplateId: 'catalog' });

    const fab = screen.getByRole('button', { name: 'Personalizar tienda' });
    expect(fab).not.toBeDisabled();
    expect(fab).not.toHaveAttribute('data-disabled', '');
  });

  it('applies the viewer toggle for customers on product routes', () => {
    renderShell('/demo-store/product/sku-1', true);

    const toggle = screen.getByRole('button', { name: 'Cambiar a modo oscuro' });
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toBeDefined();
  });

  it('themes public paths rewritten without the slug prefix', () => {
    for (const pathname of ['/', '/devoluciones', '/libro-reclamaciones', '/terminos']) {
      const { container, unmount } = renderShell(pathname, false);
      expect(container.querySelector('[data-storefront-theme]')).not.toBeNull();
      unmount();
    }
  });

  it('treats the rewritten root as the store home for floating controls', () => {
    const { container } = renderShell('/', false, { persistedTemplateId: 'catalog' });
    // The catalog id renders the minimalist page, whose header owns the cart.
    expect(container.querySelector('[data-floating-cart]')).toBeNull();
  });

  it('applies Google Sans Flex axis vars on public routes but not on platform routes', () => {
    const themeWithAxes = {
      ...createDefaultStorefrontTheme(),
      fontAxes: { wght: 700, wdth: 120, opsz: 30, slnt: -6, rond: 25, spac: 10 },
    };

    const publicView = renderShell('/demo-store', false, { storefrontTheme: themeWithAxes });
    const publicStyle = publicView.container
      .querySelector('[data-storefront-theme]')
      ?.getAttribute('style');

    expect(publicStyle).toContain('--storefront-font-weight: 700');
    expect(publicStyle).toContain('--storefront-font-stretch: 120%');
    expect(publicStyle).toContain('--storefront-font-variation-settings');
    expect(publicStyle).not.toContain("'wght'");
    expect(publicStyle).not.toContain("'wdth'");
    publicView.unmount();

    const platformView = renderShell('/demo-store/dashboard', true, {
      storefrontTheme: themeWithAxes,
    });

    expect(platformView.container.querySelector('[data-storefront-theme]')).toBeNull();
    expect(platformView.container.innerHTML).not.toContain('--storefront-font-weight');
    expect(platformView.container.innerHTML).not.toContain('--storefront-font-variation-settings');
  });

  it('does not leak storefront theme or tools into platform routes', () => {
    const { container } = renderShell('/demo-store/dashboard', true);

    expect(container.querySelector('[data-storefront-theme]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambiar a modo oscuro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Personalizar tienda' })).toBeNull();
  });

  it('hides the editor FAB without customization access even in staff preview', () => {
    renderShell('/demo-store', false, { isAdminView: true });

    expect(screen.queryByRole('button', { name: 'Cambiar a modo oscuro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Personalizar tienda' })).toBeNull();
  });

  it('mounts one customer dock and shifts it below the editor FAB for sellers', () => {
    const { container } = renderShell('/demo-store', true);

    expect(container.querySelectorAll('[data-customer-floating-actions]')).toHaveLength(1);
    expect(container.querySelector('[data-storefront-theme]')).toHaveAttribute(
      'data-editor-visible',
    );

    const componentsDir = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      'app',
      '[slug]',
      '(app)',
      'components',
    );
    const dockCss = readFileSync(join(componentsDir, 'CustomerFloatingActions.module.css'), 'utf8');
    const shellCss = readFileSync(join(componentsDir, 'StorefrontThemeShell.module.css'), 'utf8');
    const editorCss = readFileSync(join(componentsDir, 'StorefrontEditor.module.css'), 'utf8');
    const cartSource = readFileSync(join(componentsDir, 'FloatingCartButton.tsx'), 'utf8');
    const editorSource = readFileSync(join(componentsDir, 'StorefrontEditor.tsx'), 'utf8');

    expect(dockCss).toContain('top: 24px');
    expect(dockCss).toMatch(/z-index:\s*150/);
    expect(shellCss).toContain('[data-customer-floating-actions]');
    expect(shellCss).toContain('[data-editor-visible]');
    expect(shellCss).toContain('top: 88px');
    expect(shellCss).not.toContain('[data-floating-cart]');
    expect(cartSource).toContain('disabled');
    expect(editorSource).toContain('data-editor-fab');
    expect(editorCss).toContain('bottom: 24px');
    expect(editorCss).toContain('right: 24px');
    expect(editorCss).toMatch(/z-index:\s*900/);
  });

  it('moves only the cart out of the floating dock on the catalog home', () => {
    const { container } = renderShell('/demo-store', false, { persistedTemplateId: 'catalog' });

    // The catalog id renders the minimalist page, whose header owns the cart.
    expect(container.querySelector('[data-floating-cart]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeDefined();
  });

  it('keeps the floating cart on product routes under the catalog template', () => {
    const { container } = renderShell('/demo-store/product/sku-1', false, {
      persistedTemplateId: 'catalog',
    });

    expect(container.querySelector('[data-floating-cart]')).not.toBeNull();
  });

  it('moves cart and theme controls into the balanced header on the minimalist home', () => {
    const { container } = renderShell('/demo-store', false, {
      persistedTemplateId: 'minimalist',
    });

    // The minimalist id renders the balanced page, whose header owns both.
    expect(container.querySelector('[data-floating-cart]')).toBeNull();
    expect(container.querySelector('[data-customer-floating-actions]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambiar a modo oscuro' })).toBeNull();
  });

  it('moves cart and theme controls into the balanced header on the home route', () => {
    const { container } = renderShell('/demo-store', false, {
      persistedTemplateId: 'balanced',
    });

    expect(container.querySelector('[data-customer-floating-actions]')).toBeNull();
  });

  it('keeps floating controls on deeper balanced storefront routes', () => {
    const { container } = renderShell('/demo-store/product/sku-1', false, {
      persistedTemplateId: 'balanced',
    });

    expect(container.querySelector('[data-customer-floating-actions]')).not.toBeNull();
  });

  it('applies the persisted template preset for public visitors', () => {
    const { container } = renderShell('/demo-store', false, {
      hasSavedTheme: false,
      persistedTemplateId: 'catalog',
    });

    expect(container.querySelector('[data-storefront-theme]')?.getAttribute('style')).toContain(
      '#16a34a',
    );
  });

  it('applies a seller preview template only with customization access', () => {
    const seller = renderShell('/demo-store', true, {
      hasSavedTheme: false,
      searchParams: 'previewTheme=catalog',
    });

    expect(
      seller.container.querySelector('[data-storefront-theme]')?.getAttribute('style'),
    ).toContain('#16a34a');
    seller.unmount();

    const customer = renderShell('/demo-store', false, {
      hasSavedTheme: false,
      searchParams: 'previewTheme=catalog',
    });

    expect(
      customer.container.querySelector('[data-storefront-theme]')?.getAttribute('style'),
    ).toBeNull();
  });

  it('keeps the saved theme when no template is active', () => {
    const { container } = renderShell('/demo-store', false, { hasSavedTheme: true });

    expect(container.querySelector('[data-storefront-theme]')?.getAttribute('style')).toContain(
      '#6366f1',
    );
  });

  it('treats the original default template like no template for theme and cart', () => {
    const { container } = renderShell('/demo-store', false, {
      hasSavedTheme: true,
      persistedTemplateId: 'default',
    });

    expect(container.querySelector('[data-storefront-theme]')?.getAttribute('style')).toContain(
      '#6366f1',
    );
    expect(container.querySelector('[data-floating-cart]')).not.toBeNull();
  });
});
