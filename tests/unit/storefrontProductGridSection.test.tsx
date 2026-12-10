/**
 * Regression test for the isStaff vs isOwner gate in the product grid section.
 *
 * Bug: commit 1036514 changed `isOwner={isStaff}` → `isOwner={isOwner}` at the
 * StorefrontProductGridSection call site, making ALL child components use strict
 * owner gating. A permissioned staff (isStaff=true, isOwner=false) lost the
 * merchant admin view and fell back to the customer view.
 *
 * Fix: StorefrontProductGridSection now receives BOTH `isOwner` (strict, for
 * StorefrontAboutSection download button) and `isStaff` (for merchant-view
 * components: NoticeBar, OwnerActions, Feed, HiddenCatalogNotice).
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { routerPushMock, applyStorefrontTemplateMock, filtersMock } = vi.hoisted(() => ({
  routerPushMock: vi.fn(),
  applyStorefrontTemplateMock: vi.fn(),
  filtersMock: {
    hasActiveFilters: false,
    clearFilters: vi.fn(),
    filteredProducts: [] as unknown[],
  },
}));

type BuildStorefrontThemeVarsFn = (
  ...args: Parameters<typeof buildStorefrontThemeVars>
) => ReturnType<typeof buildStorefrontThemeVars>;

// ─── Mocks (vi.mock paths are relative to THIS test file) ──────────────────

vi.mock('@/core/storefront/buildStorefrontThemeVars', async (importOriginal) => {
  const actual = (await importOriginal()) as {
    buildStorefrontThemeVars: BuildStorefrontThemeVarsFn;
  };
  return {
    ...actual,
    buildStorefrontThemeVars: vi.fn(actual.buildStorefrontThemeVars),
  };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: routerPushMock }),
}));
vi.mock('@/app/[slug]/(app)/settings/actions', () => ({
  applyStorefrontTemplate: applyStorefrontTemplateMock,
}));
vi.mock('posthog-js', () => ({ posthog: { capture: vi.fn() } }));
vi.mock('@/shared/context/ThemeContext', () => ({
  useTheme: () => ({ effectiveTheme: 'light', setTheme: vi.fn() }),
}));
vi.mock('@/features/products/hooks/useProductFilters', () => ({
  useProductFilters: () => ({
    searchQuery: '',
    setSearchQuery: vi.fn(),
    selectedCategories: [],
    setSelectedCategories: vi.fn(),
    selectedBrands: [],
    setSelectedBrands: vi.fn(),
    absoluteMin: 0,
    absoluteMax: 1000,
    currentMinPrice: 0,
    setCurrentMinPrice: vi.fn(),
    currentMaxPrice: 1000,
    setCurrentMaxPrice: vi.fn(),
    showDiscountedOnly: false,
    setShowDiscountedOnly: vi.fn(),
    brandOptions: [],
    filteredProducts: filtersMock.filteredProducts,
    hasActiveFilters: filtersMock.hasActiveFilters,
    clearFilters: filtersMock.clearFilters,
  }),
}));

// Mock all sibling components that BusinessPageContent imports.
// Use @/ path alias so vitest resolves them correctly.
vi.mock('@/app/(main)/home/Feed', () => ({
  __esModule: true,
  default: ({
    cardVariant,
    gridSlot,
    gridSlotAfter,
    products,
  }: {
    cardVariant?: string;
    gridSlot?: React.ReactNode;
    gridSlotAfter?: number;
    products?: unknown[];
  }) =>
    React.createElement(
      'div',
      {
        'data-testid': 'feed',
        'data-card-variant': cardVariant,
        'data-grid-slot-after': gridSlotAfter,
        'data-product-count': products?.length,
      },
      gridSlot,
    ),
}));
vi.mock('@/app/(main)/home/FilterBar', () => ({
  __esModule: true,
  default: () => React.createElement('div', { 'data-testid': 'filter-bar' }),
}));
vi.mock('@/app/(main)/home/Pagination', () => ({
  __esModule: true,
  default: () => React.createElement('div'),
}));
vi.mock('@/app/(main)/home/components/ProductFiltersTopBar', () => ({
  __esModule: true,
  default: () => React.createElement('div', { 'data-testid': 'filters-topbar' }),
}));
vi.mock('@/app/[slug]/(app)/components/MinimalistFilters', () => ({
  MinimalistFilters: () => React.createElement('div', { 'data-testid': 'minimalist-filters' }),
  sortMinimalistProducts: (products: unknown[]) => products,
}));
vi.mock('@/app/[slug]/(app)/components/MinimalistHeader', () => ({
  MinimalistHeader: () => React.createElement('header', { 'data-testid': 'minimalist-header' }),
}));
vi.mock('@/app/[slug]/(app)/components/CatalogCartPill', () => ({
  CatalogCartPill: () => React.createElement('div', { 'data-testid': 'catalog-cart-pill' }),
}));
vi.mock('@/app/(main)/home/Hero', () => ({
  __esModule: true,
  default: () => React.createElement('div', { 'data-testid': 'hero' }),
}));
vi.mock('@/app/(main)/home/FeaturedItems', () => ({
  __esModule: true,
  default: () => React.createElement('div', { 'data-testid': 'featured-items' }),
}));
vi.mock('@/app/[slug]/(app)/components/BalancedHeader', () => ({
  BalancedHeader: () => React.createElement('header', { 'data-testid': 'balanced-header' }),
}));
vi.mock('@/shared/components/ui/surfaces/Dialog', () => ({
  Dialog: ({ children, open, id }: { children?: React.ReactNode; open?: boolean; id?: string }) =>
    open
      ? React.createElement('div', { role: 'dialog', 'aria-modal': 'true', id }, children)
      : null,
}));

// Mock BusinessPageContent's heavy dependencies.
vi.mock('@/features/storage/context/StorageContext', () => ({
  StorageProvider: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
  useStorage: () => ({ deleteProduct: vi.fn(), saveProductBackground: vi.fn() }),
}));
vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: () => null,
  Button: ({ children, ...p }: React.ComponentProps<'button'>) =>
    React.createElement('button', { ...p, type: 'button' }, children),
  Icon: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('span', null, children),
}));
vi.mock('@/shared/components/ui/buttons/Button', () => ({
  Button: ({ children, ...p }: React.ComponentProps<'button'>) =>
    React.createElement('button', p, children),
}));
vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('span', null, children),
}));
vi.mock('@/app/[slug]/(app)/components/ProductPreviewSheet', () => ({
  __esModule: true,
  default: () => null,
}));
vi.mock('@/app/[slug]/(app)/components/StorefrontEditor', () => ({
  StorefrontEditor: () => null,
}));
vi.mock('@/app/[slug]/(app)/components/ThemeToggle', () => ({
  ThemeToggle: () => null,
  useStorefrontThemeToggle: () => ({ currentScheme: 'light', onToggle: vi.fn() }),
}));
vi.mock('@/app/[slug]/(app)/components/schemeResolution', () => ({
  resolveActiveScheme: () => 'light',
}));
vi.mock('@/app/[slug]/(app)/components/FloatingCartButton', () => ({
  FloatingCartButton: () => null,
}));
vi.mock('@/app/[slug]/(app)/components/CartDrawer', () => ({ CartDrawer: () => null }));
vi.mock('@/app/[slug]/(app)/components/FloatingChatFab', () => ({
  FloatingChatFab: () => null,
}));
vi.mock('@/app/[slug]/(app)/components/BasicContactDialog', () => ({
  BasicContactDialog: () => null,
}));
vi.mock('@/app/[slug]/(app)/components/LookupOrderModal', () => ({
  LookupOrderModal: () => null,
}));
vi.mock('@/features/storage/components/DeleteProductDialog', () => ({
  DeleteProductDialog: () => null,
}));
vi.mock('@/features/storage/components/createProduct/CreateProductSheet', () => ({
  CreateProductSheet: () => null,
}));
vi.mock('@/app/[slug]/(app)/Footer', () => ({ Footer: () => null }));
vi.mock('@/app/[slug]/(app)/components/mapToStorageProduct', () => ({
  mapToStorageProduct: (p: unknown) => p,
}));

// ─── Real imports (after mocks are hoisted by vitest) ──────────────────────

import BusinessPageContent from '@/app/[slug]/(app)/BusinessPageContent';
import { StorefrontAboutSection } from '@/app/[slug]/(app)/StorefrontAboutSection';
import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import type { Business } from '@/types/business';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

// ─── Fixtures ──────────────────────────────────────────────────────────────

const business = {
  id: 'b1',
  ownerId: 'u1',
  name: 'Test Store',
  slug: 'test-store',
  coverImageUrl: null,
  heroImages: [],
  logoUrl: null,
  address: 'Av. Test 123',
  storeType: 'Ropa',
  description: 'Tienda de prueba',
  whatsappNumber: null,
  email: null,
  socialLinks: null,
  taxId: null,
  personType: null,
  country: null,
  city: null,
  departamento: null,
  provincia: null,
  distrito: null,
  legalRepPhone: null,
  legalRepName: null,
  legalRepRole: null,
  verificationStatus: 'unverified',
} as unknown as Business;

const layout = {
  id: 'layout-1',
  sections: [
    {
      id: 'grid-1',
      type: 'product_grid' as const,
      visible: true,
      config: { columns: 2, cardStyle: 'compact' },
    },
  ],
};

const balancedLayout = {
  version: 1,
  sections: [
    { id: 'hero-1', type: 'hero' as const, visible: true, order: 0 },
    {
      id: 'grid-1',
      type: 'product_grid' as const,
      visible: true,
      order: 1,
      config: {
        columns: { mobile: 1, tablet: 2, desktop: 4 },
        gap: { mobile: 'md' as const, tablet: 'md' as const, desktop: 'lg' as const },
        cardStyle: 'compact' as const,
      },
    },
  ],
};

function stubMobileMatchMedia() {
  const mediaQueryList = {
    matches: true,
    media: '(max-width: 900px)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  const original = window.matchMedia;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => mediaQueryList),
  });

  return () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: original,
    });
  };
}

// ─── Grid section: merchant-view gating (isStaff) ──────────────────────────

describe('StorefrontProductGridSection — merchant-view uses isStaff', () => {
  it('staff (isStaff=true, isOwner=false) sees "Agregar Producto" (owner actions)', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={true}
        storefrontLayout={layout}
      />,
    );
    expect(screen.getByText('Agregar Producto')).toBeDefined();
  });

  it('customer (isStaff=false, isOwner=false) does NOT see "Agregar Producto"', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
      />,
    );
    expect(screen.queryByText('Agregar Producto')).toBeNull();
  });

  it('owner (isOwner=true, isStaff=true) sees "Agregar Producto"', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={true}
        isStaff={true}
        storefrontLayout={layout}
      />,
    );
    expect(screen.getByText('Agregar Producto')).toBeDefined();
  });
});

// ─── Paint surface: the shell owns the single scoped surface ─────────────

describe('StorefrontContent — one scoped paint surface', () => {
  it('does not duplicate theme vars on the home content root', () => {
    const buildVars = vi.mocked(buildStorefrontThemeVars);
    buildVars.mockClear();

    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
      />,
    );

    const root = container.querySelector('div.page-container');
    expect(root).not.toBeNull();
    expect(root?.children.length).toBeGreaterThan(0);
    expect(root?.getAttribute('style')).toBeNull();
    expect(buildVars).not.toHaveBeenCalled();
  });

  it('does not write storefront theme vars to document.documentElement', () => {
    const setProperty = vi.spyOn(document.documentElement.style, 'setProperty');
    try {
      render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={layout}
        />,
      );

      const storefrontWrites = setProperty.mock.calls.filter(
        ([name]) =>
          typeof name === 'string' &&
          (name.startsWith('--storefront-') || name.startsWith('--md-sys-')),
      );
      expect(storefrontWrites).toEqual([]);
    } finally {
      setProperty.mockRestore();
    }
  });
});

// ─── Grid section: notice bar uses isStaff ─────────────────────────────────

describe('StorefrontProductGridSection — notice bar uses isStaff', () => {
  it('staff without payment sees owner plan-upgrade prompt', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={true}
        storefrontLayout={layout}
        hasPaymentGateway={false}
      />,
    );
    expect(screen.getByText(/Actualiza tu plan para aceptar pagos automáticos/)).toBeDefined();
  });

  it('customer does NOT see owner payment prompts', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        hasPaymentGateway={false}
      />,
    );
    expect(screen.queryByText(/Actualiza tu plan para aceptar pagos automáticos/)).toBeNull();
  });
});

describe('Balanced storefront business information', () => {
  it('shows a short description on the card and the full business profile in the modal', () => {
    const fullDescription =
      'EA Tech Solutions ofrece productos seleccionados para cada necesidad de sus clientes. '.repeat(
        4,
      );
    const businessWithContact = {
      ...business,
      description: fullDescription,
      whatsappNumber: '+51 999 111 222',
    };

    render(
      <BusinessPageContent
        business={businessWithContact}
        isOwner={false}
        isStaff={false}
        storefrontLayout={balancedLayout}
        activeTemplateId="minimalist"
      />,
    );

    const infoCard = screen.getByTestId('balanced-business-info');
    expect(infoCard).toHaveTextContent('Tipo de empresa');
    expect(infoCard).toHaveTextContent('Ropa');
    expect(infoCard).toHaveTextContent('+51 999 111 222');
    expect(infoCard).toHaveTextContent('Av. Test 123');
    expect(infoCard.textContent).toContain(`${fullDescription.slice(0, 80).trimEnd()}...`);
    expect(screen.getByTestId('balanced-hero-slot').nextElementSibling).toBe(infoCard);

    fireEvent.click(infoCard);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Nosotros');
    expect(dialog).toHaveTextContent(fullDescription);
    expect(dialog).toHaveTextContent('Av. Test 123');
    expect(dialog).toHaveTextContent('Test Store');
    expect(dialog.querySelector('[data-testid="business-info-body"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// ─── Template preview banner ───────────────────────────────────────────────

describe('BusinessPageContent — template preview banner', () => {
  it('renders the placeholder label when provided', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={true}
        isStaff={true}
        storefrontLayout={layout}
        previewTemplateLabel="Equilibrado"
      />,
    );

    expect(screen.getByTestId('storefront-template-preview')).toHaveTextContent('Equilibrado');
  });

  it('does not render the banner without a preview label', () => {
    render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
      />,
    );

    expect(screen.queryByTestId('storefront-template-preview')).toBeNull();
  });

  it('shows the apply action only when the preview has a template id', () => {
    const { rerender } = render(
      <BusinessPageContent
        business={business}
        isOwner
        isStaff
        storefrontLayout={layout}
        previewTemplateLabel="Equilibrado"
      />,
    );

    expect(screen.queryByText('Aplicar template')).toBeNull();

    rerender(
      <BusinessPageContent
        business={business}
        isOwner
        isStaff
        storefrontLayout={layout}
        previewTemplateLabel="Equilibrado"
        previewTemplateId="balanced"
      />,
    );

    expect(screen.getByText('Aplicar template')).toBeDefined();
  });

  it('does not show apply after the preview is applied and the URL is clean', () => {
    const applied = render(
      <BusinessPageContent
        business={business}
        isOwner
        isStaff
        storefrontLayout={layout}
        previewTemplateLabel="Equilibrado"
        previewTemplateId="balanced"
      />,
    );

    expect(screen.getByTestId('storefront-template-preview')).toBeDefined();
    applied.unmount();

    // A fresh load of /slug has no preview params, so the server passes no
    // preview label or id even though the template is persisted.
    render(
      <BusinessPageContent
        business={business}
        isOwner
        isStaff
        storefrontLayout={layout}
        activeTemplateId="balanced"
      />,
    );

    expect(screen.queryByTestId('storefront-template-preview')).toBeNull();
    expect(screen.queryByText('Aplicar template')).toBeNull();
  });

  describe('applying the preview template', () => {
    beforeEach(() => {
      routerPushMock.mockClear();
      applyStorefrontTemplateMock.mockReset();
    });

    it('persists the template and returns to the clean storefront URL', async () => {
      applyStorefrontTemplateMock.mockResolvedValue({ success: true, templateId: 'balanced' });

      render(
        <BusinessPageContent
          business={business}
          isOwner
          isStaff
          storefrontLayout={layout}
          previewTemplateLabel="Equilibrado"
          previewTemplateId="balanced"
        />,
      );

      fireEvent.click(screen.getByText('Aplicar template'));

      await waitFor(() => {
        expect(applyStorefrontTemplateMock).toHaveBeenCalledWith('b1', 'test-store', 'balanced');
      });
      await waitFor(() => {
        expect(routerPushMock).toHaveBeenCalledWith('/test-store');
      });
    });

    it('keeps the preview and shows the error when applying fails', async () => {
      applyStorefrontTemplateMock.mockResolvedValue({
        success: false,
        error: 'Funcion disponible solo para planes con personalizacion de storefront.',
      });

      render(
        <BusinessPageContent
          business={business}
          isOwner
          isStaff
          storefrontLayout={layout}
          previewTemplateLabel="Equilibrado"
          previewTemplateId="balanced"
        />,
      );

      fireEvent.click(screen.getByText('Aplicar template'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Funcion disponible solo para planes con personalizacion de storefront.',
        );
      });
      expect(routerPushMock).not.toHaveBeenCalled();
    });
  });
});

// ─── Catalog template: sidebar + main layout ──────────────────────────────

describe('BusinessPageContent — catalog template layout', () => {
  const catalogLayout = {
    id: 'layout-1',
    sections: [
      {
        id: 'grid-1',
        type: 'product_grid' as const,
        visible: true,
        config: { columns: 4, cardStyle: 'default' },
      },
    ],
  };

  it('renders the catalog sidebar + main layout for the catalog template', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
      />,
    );

    const layoutRoot = container.querySelector('[data-testid="catalog-layout"]');
    expect(layoutRoot).not.toBeNull();

    const sidebar = layoutRoot?.querySelector('aside');
    expect(sidebar).not.toBeNull();
    expect(sidebar?.textContent).toContain('Test Store');
    // Catalog builds its own titled rail blocks (Marcas, Categorías, Precios and
    // Ofertas), so the shared filter bar must not render.
    expect(sidebar?.querySelector('[data-testid="filters-topbar"]')).toBeNull();
    expect(sidebar?.querySelector('section[aria-label="Marcas"]')).not.toBeNull();
    expect(sidebar?.querySelector('section[aria-label="Categorías"]')).not.toBeNull();
    expect(sidebar?.querySelector('section[aria-label="Precios"]')).not.toBeNull();
    expect(sidebar?.querySelector('section[aria-label="Ofertas"]')).not.toBeNull();
    expect(layoutRoot?.querySelector('[data-testid="filter-bar"]')).toBeNull();
    expect(layoutRoot?.querySelector('[data-testid="catalog-navbar"]')).not.toBeNull();
    expect(layoutRoot?.querySelector('[data-testid="catalog-cart-pill"]')).not.toBeNull();
    expect(sidebar?.querySelector('[data-testid="catalog-cart-pill"]')).toBeNull();
    expect(
      layoutRoot?.querySelector('[data-testid="feed"]')?.getAttribute('data-card-variant'),
    ).toBe('catalog');
  });

  it('shows 10 products per page in the catalog template', () => {
    filtersMock.filteredProducts = Array.from({ length: 11 }, (_, index) => ({ id: `p${index}` }));

    try {
      const { container } = render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={catalogLayout}
          activeTemplateId="balanced"
        />,
      );

      expect(
        container.querySelector('[data-testid="feed"]')?.getAttribute('data-product-count'),
      ).toBe('10');
    } finally {
      filtersMock.filteredProducts = [];
    }
  });

  it('shows catalog filters on Nosotros and navigates to products after selecting one', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
        categories={[{ id: 'category-1', name: 'Ropa' } as never]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Nosotros' }));

    const sidebar = container.querySelector('[data-testid="catalog-layout"] aside');
    expect(sidebar?.querySelector('section[aria-label="Categorías"]')).not.toBeNull();
    const categoriesButton = screen.getByRole('button', { name: /Todas las categorías/ });
    expect(categoriesButton).toBeInTheDocument();

    fireEvent.click(categoriesButton);
    fireEvent.click(screen.getByRole('button', { name: 'Ropa' }));

    expect(screen.getByRole('button', { name: 'Productos' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('offers the catalog mobile filter drawer on Nosotros', () => {
    const restoreMatchMedia = stubMobileMatchMedia();

    try {
      render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={catalogLayout}
          activeTemplateId="balanced"
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Nosotros' }));

      expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeInTheDocument();
    } finally {
      restoreMatchMedia();
    }
  });

  it('shows the clear-filters X on the Marcas title row when filters are active', () => {
    filtersMock.hasActiveFilters = true;

    try {
      const { container } = render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={catalogLayout}
          activeTemplateId="balanced"
        />,
      );

      const brandSection = container.querySelector(
        '[data-testid="catalog-layout"] section[aria-label="Marcas"]',
      );
      const clearButton = screen.getByRole('button', { name: 'Limpiar filtros' });

      expect(brandSection?.contains(clearButton)).toBe(true);

      fireEvent.click(clearButton);

      expect(filtersMock.clearFilters).toHaveBeenCalled();
    } finally {
      filtersMock.hasActiveFilters = false;
    }
  });

  it('shows the catalog navbar cart only for customers', () => {
    const { container, rerender } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
      />,
    );

    expect(container.querySelector('[data-testid="catalog-cart-pill"]')).not.toBeNull();

    rerender(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
      />,
    );

    // Staff previews keep the theme toggle but must not see the customer cart.
    expect(container.querySelector('[data-testid="catalog-cart-pill"]')).toBeNull();
  });

  it('pins the customer order lookup to the bottom of the catalog filter rail', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
      />,
    );

    const sidebar = container.querySelector('[data-testid="catalog-layout"] aside');
    expect(sidebar?.textContent).toContain('Ver Pedido');
  });

  it('opens and closes the catalog filter drawer', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayout}
        activeTemplateId="balanced"
      />,
    );

    const sidebar = container.querySelector('[data-testid="catalog-layout"] aside');
    expect(sidebar?.getAttribute('data-open')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));
    expect(sidebar?.getAttribute('data-open')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar filtros' }));
    expect(sidebar?.getAttribute('data-open')).toBe('false');
  });

  it('portals the catalog mobile filter drawer outside the storefront root', async () => {
    const restoreMatchMedia = stubMobileMatchMedia();

    try {
      const { container } = render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={catalogLayout}
          activeTemplateId="balanced"
        />,
      );

      // On mobile the in-layout aside is replaced by the portaled drawer so it
      // is not trapped under the app sidebar by the storefront stacking context.
      await waitFor(() =>
        expect(container.querySelector('[data-testid="catalog-layout"] aside')).toBeNull(),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));

      const drawer = screen.getByTestId('catalog-mobile-drawer');
      expect(drawer.getAttribute('data-open')).toBe('true');
      expect(drawer.closest('[data-testid="catalog-layout"]')).toBeNull();
    } finally {
      restoreMatchMedia();
    }
  });

  it('renders the catalog hero inside the product grid at the right of the second row', () => {
    const catalogLayoutWithHero = {
      id: 'layout-hero',
      sections: [
        { id: 'hero-1', type: 'hero' as const, visible: true, order: 0 },
        {
          id: 'grid-1',
          type: 'product_grid' as const,
          visible: true,
          order: 1,
          config: {
            columns: { mobile: 1, tablet: 2, desktop: 4 },
            gap: { mobile: 'md', tablet: 'lg', desktop: 'lg' },
            cardStyle: 'default',
          },
        },
      ],
    };

    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={catalogLayoutWithHero}
        activeTemplateId="balanced"
      />,
    );

    const feed = container.querySelector('[data-testid="feed"]');
    const heroSlot = feed?.querySelector('[data-testid="catalog-hero-slot"]');
    expect(heroSlot).not.toBeNull();
    expect(heroSlot?.querySelector('[data-testid="hero"]')).not.toBeNull();
    // 4 desktop columns: after the first row (4) plus the two leading products
    // of the second row, so the carousel sits on the right edge.
    expect(feed?.getAttribute('data-grid-slot-after')).toBe('6');
    // The hero is moved into the grid instead of rendering above it.
    expect(container.querySelectorAll('[data-testid="hero"]')).toHaveLength(1);
  });

  it('renders the balanced template with a filter sidebar and no top filter bar', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        activeTemplateId="minimalist"
        categories={[{ id: 'c1', name: 'Ropa' } as never]}
      />,
    );

    const balanced = container.querySelector('[data-testid="balanced-layout"]');
    expect(balanced).not.toBeNull();
    expect(balanced?.querySelector('[data-testid="filters-topbar"]')).not.toBeNull();
    expect(balanced?.querySelector('[data-testid="feed"]')).not.toBeNull();
    expect(balanced?.querySelector('[data-testid="feed"]')?.getAttribute('data-card-variant')).toBe(
      'balanced',
    );
    // The balanced template drops the redundant top bar (search lives in the
    // navbar) and the category chips (the featured section covers categories).
    expect(container.querySelector('[data-testid="filter-bar"]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Todas' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ropa' })).toBeNull();
  });

  it('opens and closes the balanced filter drawer', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        activeTemplateId="minimalist"
      />,
    );

    const sidebar = container.querySelector('#balanced-filters');
    expect(sidebar?.getAttribute('data-open')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));
    expect(sidebar?.getAttribute('data-open')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar filtros' }));
    expect(sidebar?.getAttribute('data-open')).toBe('false');
  });

  it('portals the balanced mobile filter drawer outside the storefront root', async () => {
    const restoreMatchMedia = stubMobileMatchMedia();

    try {
      const { container } = render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff={false}
          storefrontLayout={layout}
          activeTemplateId="minimalist"
        />,
      );

      // On mobile the in-rail aside is replaced by the portaled drawer.
      await waitFor(() => expect(container.querySelector('#balanced-filters')).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));

      const drawer = screen.getByTestId('balanced-mobile-drawer');
      expect(drawer.getAttribute('data-open')).toBe('true');
      expect(drawer.closest('[data-testid="balanced-layout"]')).toBeNull();
      expect(container.querySelector('#balanced-filters')).toBeNull();
    } finally {
      restoreMatchMedia();
    }
  });

  it('closes the filter drawer when the add-product sheet opens', async () => {
    const restoreMatchMedia = stubMobileMatchMedia();

    try {
      render(
        <BusinessPageContent
          business={business}
          isOwner={false}
          isStaff
          storefrontLayout={layout}
          activeTemplateId="minimalist"
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));
      const drawer = screen.getByTestId('balanced-mobile-drawer');
      expect(drawer.getAttribute('data-open')).toBe('true');

      fireEvent.click(screen.getByText('Agregar Producto'));

      await waitFor(() => expect(drawer.getAttribute('data-open')).toBe('false'));
    } finally {
      restoreMatchMedia();
    }
  });

  it('keeps the default stacked layout for other templates', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        activeTemplateId="minimalist"
      />,
    );

    expect(container.querySelector('[data-testid="catalog-layout"]')).toBeNull();
  });
});

describe('BusinessPageContent — balanced template hero rail', () => {
  const layoutWithHero = {
    id: 'layout-hero',
    sections: [
      {
        id: 'hero-1',
        type: 'hero' as const,
        visible: true,
        order: 1,
      },
      {
        id: 'grid-1',
        type: 'product_grid' as const,
        visible: true,
        order: 2,
        config: { columns: 3, cardStyle: 'default' },
      },
    ],
  };

  it('renders the hero inside the balanced left rail exactly once', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithHero}
        activeTemplateId="minimalist"
      />,
    );

    const balanced = container.querySelector('[data-testid="balanced-layout"]');
    expect(balanced).not.toBeNull();
    const heroSlot = balanced?.querySelector('[data-testid="balanced-hero-slot"]');
    expect(heroSlot).not.toBeNull();
    expect(heroSlot?.querySelector('[data-testid="hero"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="hero"]')).toHaveLength(1);
  });

  it('does not render a hero rail outside the balanced template', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithHero}
        activeTemplateId="default"
      />,
    );

    expect(container.querySelector('[data-testid="balanced-hero-slot"]')).toBeNull();
    expect(container.querySelectorAll('[data-testid="hero"]')).toHaveLength(1);
  });
});

describe('BusinessPageContent — minimalist template layout', () => {
  it('renders a centered minimalist layout with a products heading', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        activeTemplateId="catalog"
      />,
    );

    const minimalist = container.querySelector('[data-testid="minimalist-layout"]');
    expect(minimalist).not.toBeNull();
    expect(container.querySelector('[data-testid="minimalist-header"]')).not.toBeNull();
    expect(minimalist?.querySelector('[data-testid="minimalist-filters"]')).not.toBeNull();
    expect(minimalist?.querySelector('[data-testid="feed"]')).not.toBeNull();
    expect(
      minimalist?.querySelector('[data-testid="feed"]')?.getAttribute('data-card-variant'),
    ).toBe('minimal');
    expect(screen.getByRole('heading', { name: 'Nuestros Productos' })).toBeDefined();
    expect(container.querySelector('[data-testid="catalog-layout"]')).toBeNull();
    expect(container.querySelector('[data-testid="balanced-layout"]')).toBeNull();
  });

  it('hides the featured categories section in the minimalist template', () => {
    const layoutWithCategories = {
      id: 'layout-categories',
      sections: [
        {
          id: 'featured-1',
          type: 'featured_categories' as const,
          visible: true,
          order: 0,
        },
        {
          id: 'grid-1',
          type: 'product_grid' as const,
          visible: true,
          order: 1,
          config: { columns: 3, cardStyle: 'compact' },
        },
      ],
    };

    const { rerender } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithCategories}
        activeTemplateId="catalog"
      />,
    );

    expect(screen.queryByTestId('featured-items')).toBeNull();

    rerender(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithCategories}
        activeTemplateId="default"
      />,
    );

    expect(screen.getByTestId('featured-items')).toBeDefined();
  });

  it('hides the featured categories section in the catalog template', () => {
    const layoutWithCategories = {
      id: 'layout-categories',
      sections: [
        {
          id: 'featured-1',
          type: 'featured_categories' as const,
          visible: true,
          order: 0,
        },
        {
          id: 'grid-1',
          type: 'product_grid' as const,
          visible: true,
          order: 1,
          config: { columns: 4, cardStyle: 'catalog' },
        },
      ],
    };

    const { rerender } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithCategories}
        activeTemplateId="balanced"
      />,
    );

    // Categories live in the catalog filter rail, so the block above the grid
    // would duplicate them.
    expect(screen.queryByTestId('featured-items')).toBeNull();

    rerender(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layoutWithCategories}
        activeTemplateId="default"
      />,
    );

    expect(screen.getByTestId('featured-items')).toBeDefined();
  });
});

describe('BusinessPageContent — original default template layout', () => {
  it('renders the stacked layout with default cards for the original template', () => {
    const { container } = render(
      <BusinessPageContent
        business={business}
        isOwner={false}
        isStaff={false}
        storefrontLayout={layout}
        activeTemplateId="default"
      />,
    );

    expect(container.querySelector('[data-testid="catalog-layout"]')).toBeNull();
    expect(container.querySelector('[data-testid="balanced-layout"]')).toBeNull();
    expect(container.querySelector('[data-testid="minimalist-layout"]')).toBeNull();
    expect(container.querySelector('[data-testid="feed"]')?.getAttribute('data-card-variant')).toBe(
      'default',
    );
  });
});

// ─── About section: download button uses strict isOwner ────────────────────

describe('StorefrontAboutSection — download gated by strict isOwner only', () => {
  it('hides download button when isOwner=false (staff without ownership)', () => {
    render(
      <StorefrontAboutSection
        business={business}
        storefrontTheme={null}
        previewCardTheme={null}
        isOwner={false}
      />,
    );
    expect(screen.queryByLabelText('Descargar tarjeta')).toBeNull();
  });

  it('shows download button when isOwner=true (actual owner)', () => {
    render(
      <StorefrontAboutSection
        business={business}
        storefrontTheme={null}
        previewCardTheme={null}
        isOwner={true}
      />,
    );
    expect(screen.getByLabelText('Descargar tarjeta')).toBeDefined();
  });
});
