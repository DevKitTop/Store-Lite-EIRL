import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: (props: { alt?: string }) => React.createElement('img', { alt: props.alt ?? '' }),
}));
vi.mock('next/link', () => ({
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'demo-store' }),
}));
vi.mock('@app/[slug]/(app)/components/lazyCheckout', () => ({
  LazyCheckout: () => null,
}));
vi.mock('@/features/storage/components/DeleteProductDialog', () => ({
  DeleteProductDialog: () => null,
}));
vi.mock('@/features/storage/components/createProduct/CreateProductSheet', () => ({
  CreateProductSheet: () => null,
}));
vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: () => null,
  Icon: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('@/shared/components/ui/buttons', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
    disabled?: boolean;
  }) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  IconButton: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
    disabled?: boolean;
  }) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

import { ProductItemView } from '@/app/(main)/home/components/ProductItemView';

const baseProps = {
  product: {
    id: 'p1',
    title: 'Camiseta',
    stock: 3,
    isAvailable: true,
    brand: 'Marca',
    tags: [],
    shippingInfo: null,
    saleStatus: 'NORMAL',
    secondPrice: null,
    stars: 0,
  },
  isOwner: false,
  isSaving: false,
  isToggling: false,
  isEditOpen: false,
  isDeleteOpen: false,
  isProductInCart: false,
  currentImgIndex: 0,
  allImages: [],
  mainImage: null,
  categoryName: 'Ropa',
  currencySymbol: 'S/',
  originalPrice: null,
  discount: null,
  price: 49.9,
  storageProduct: {} as never,
  alert: { open: false, description: '', color: 'success', icon: 'check_circle' },
  onEditOpen: vi.fn(),
  onDeleteOpen: vi.fn(),
  onDeleteClose: vi.fn(),
  onEditClose: vi.fn(),
  onConfirmDelete: vi.fn(),
  onSaveProduct: vi.fn(),
  onToggleStatus: vi.fn(),
  onImageIndexChange: vi.fn(),
  onSavingChange: vi.fn(),
  onAlertClose: vi.fn(),
  onAddToCart: vi.fn(),
  onLike: vi.fn(),
  isLiking: false,
  isPaymentModalOpen: false,
  onPaymentModalClose: vi.fn(),
  onBuyNow: vi.fn(),
} as React.ComponentProps<typeof ProductItemView>;

describe('ProductItemView — catalog card variant', () => {
  it('renders the category subtitle and hides the header category for the catalog variant', () => {
    render(<ProductItemView {...baseProps} cardVariant="catalog" />);

    expect(screen.getByTestId('product-category-subtitle').textContent).toBe('Ropa');
    expect(screen.queryByTestId('product-header-category')).toBeNull();
  });

  it('keeps the header category and omits the subtitle for the default variant', () => {
    render(<ProductItemView {...baseProps} />);

    expect(screen.queryByTestId('product-category-subtitle')).toBeNull();
    expect(screen.getByTestId('product-header-category').textContent).toContain('Ropa');
  });

  it('renders a catalog hover add-to-cart pill that calls onAddToCart', () => {
    const onAddToCart = vi.fn();
    render(<ProductItemView {...baseProps} cardVariant="catalog" onAddToCart={onAddToCart} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar Camiseta al carrito' }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  it('omits the catalog hover add-to-cart pill for the default variant', () => {
    render(<ProductItemView {...baseProps} />);

    expect(screen.queryByRole('button', { name: 'Agregar Camiseta al carrito' })).toBeNull();
  });
});

describe('ProductItemView — minimal card variant', () => {
  it('renders a flat card with the category subtitle and price', () => {
    const { container } = render(<ProductItemView {...baseProps} cardVariant="minimal" />);

    expect(container.querySelector('article')?.getAttribute('data-variant')).toBe('minimal');
    expect(screen.getByTestId('product-category-subtitle').textContent).toBe('Ropa');
    expect(container.textContent).toContain('S/');
    expect(container.textContent).toContain('49');
  });

  it('adds the product to the cart from the outline button', () => {
    const onAddToCart = vi.fn();
    render(<ProductItemView {...baseProps} cardVariant="minimal" onAddToCart={onAddToCart} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  it('omits the footer cart button and buy actions', () => {
    render(<ProductItemView {...baseProps} cardVariant="minimal" />);

    expect(screen.queryByRole('button', { name: 'Agregar al carrito' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Comprar' })).toBeNull();
  });

  it('uses the heart icon and a superscript price in the minimal card', () => {
    const { container } = render(<ProductItemView {...baseProps} cardVariant="minimal" />);

    expect(screen.getByText('favorite_border')).toBeDefined();
    const superscripts = container.querySelectorAll('sup');
    expect(superscripts.length).toBeGreaterThanOrEqual(1);
    expect(container.querySelector('sup')?.textContent).toContain('S/');
  });
});

describe('ProductItemView — balanced card variant', () => {
  it('hides the header category and category subtitle', () => {
    render(<ProductItemView {...baseProps} cardVariant="balanced" />);

    expect(screen.queryByTestId('product-header-category')).toBeNull();
    expect(screen.queryByTestId('product-category-subtitle')).toBeNull();
  });

  it('renders the price pill and adds the product to the cart', () => {
    const onAddToCart = vi.fn();
    render(<ProductItemView {...baseProps} cardVariant="balanced" onAddToCart={onAddToCart} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar Camiseta al carrito' }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  it('hides the footer cart button in favor of the price pill', () => {
    render(<ProductItemView {...baseProps} cardVariant="balanced" />);

    expect(screen.queryByRole('button', { name: 'Agregar al carrito' })).toBeNull();
  });

  it('shows the struck-through original price when discounted', () => {
    const { container } = render(
      <ProductItemView
        {...baseProps}
        cardVariant="balanced"
        originalPrice={80}
        discount={20}
        price={64}
      />,
    );

    expect(container.textContent).toContain('80');
    expect(container.textContent).toContain('64');
  });
});
