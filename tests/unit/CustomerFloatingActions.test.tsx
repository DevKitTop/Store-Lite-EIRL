import { CustomerFloatingActions } from '@/app/[slug]/(app)/components/CustomerFloatingActions';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCartValue } = vi.hoisted(() => ({
  mockCartValue: {
    cartItems: [] as { id: string }[],
    totalItems: 0,
    setIsCartOpen: vi.fn(),
  },
}));

vi.mock('@/features/storage/context/CartContext', () => ({
  useCart: () => mockCartValue,
}));

function renderDock(showThemeToggle = true, onToggle = vi.fn(), showCartButton = true) {
  const result = render(
    <CustomerFloatingActions
      currentScheme="light"
      onToggle={onToggle}
      showThemeToggle={showThemeToggle}
      showCartButton={showCartButton}
    />,
  );
  const dock = result.container.querySelector('[data-customer-floating-actions]');
  const cart = result.container.querySelector('[data-floating-cart] > *');
  return { ...result, dock, cart };
}

beforeEach(() => {
  mockCartValue.cartItems = [];
  mockCartValue.totalItems = 0;
  mockCartValue.setIsCartOpen.mockClear();
});

describe('CustomerFloatingActions', () => {
  it('renders a single dock with a disabled cart button and no badge when the cart is empty', () => {
    const { container, dock, cart } = renderDock();

    expect(dock).not.toBeNull();
    expect(dock?.querySelectorAll('[data-floating-cart]')).toHaveLength(1);
    expect(cart).not.toBeNull();
    expect(cart).toHaveAttribute('aria-label', 'Carrito vacío');
    expect(cart).toHaveAttribute('disabled');
    expect(container.querySelector('.badge-num')).toBeNull();
    expect(container.querySelector('.badge-dot')).toBeNull();

    fireEvent.click(cart!);
    expect(mockCartValue.setIsCartOpen).not.toHaveBeenCalled();
  });

  it('renders an enabled cart button that opens the cart with a visible count', () => {
    mockCartValue.cartItems = [{ id: 'product-1' }];
    mockCartValue.totalItems = 2;

    const { container, cart } = renderDock();

    expect(cart).not.toBeNull();
    expect(cart).not.toHaveAttribute('disabled');
    expect(cart).toHaveAttribute('aria-label', 'Abrir carrito (2)');
    expect(container.querySelector('.badge-num')).toHaveTextContent('2');

    fireEvent.click(cart!);
    expect(mockCartValue.setIsCartOpen).toHaveBeenCalledWith(true);
  });

  it('renders the theme button only when allowed and forwards its click', () => {
    const onToggle = vi.fn();
    const hidden = renderDock(false, onToggle);

    expect(screen.queryByRole('button', { name: /cambiar a modo/i })).toBeNull();
    hidden.unmount();

    const visible = renderDock(true, onToggle);

    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeDefined();
    expect(visible.dock?.querySelector('[aria-hidden="true"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('does not render the dock for a seller view with neither customer action', () => {
    const { container, dock, cart } = renderDock(false, vi.fn(), false);

    expect(dock).toBeNull();
    expect(cart).toBeNull();
    expect(container.querySelector('[data-floating-cart]')).toBeNull();
  });

  it('keeps the cart button available to customers when the theme button is hidden', () => {
    const { cart } = renderDock(false, vi.fn(), true);

    expect(cart).not.toBeNull();
    expect(cart).toHaveAttribute('aria-label', 'Carrito vacío');
    expect(screen.queryByRole('button', { name: /cambiar a modo/i })).toBeNull();
  });

  it('separates the two dock actions with visible spacing', () => {
    const cssPath = join(
      dirname(fileURLToPath(import.meta.url)),
      '../../app/[slug]/(app)/components/CustomerFloatingActions.module.css',
    );
    const css = readFileSync(cssPath, 'utf8');
    const dockBlock = css.match(/\.dock\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(dockBlock).toContain('gap: 0.5rem');
  });
});
