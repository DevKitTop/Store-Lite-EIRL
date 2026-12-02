import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useCartMock } = vi.hoisted(() => ({ useCartMock: vi.fn() }));

vi.mock('@/features/storage/context/CartContext', () => ({
  useCart: useCartMock,
}));
vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('span', null, children),
}));

import { CatalogCartPill } from '@/app/[slug]/(app)/components/CatalogCartPill';
import { fireEvent, render, screen } from '@testing-library/react';

const setIsCartOpen = vi.fn();

beforeEach(() => {
  setIsCartOpen.mockClear();
});

describe('CatalogCartPill', () => {
  it('shows the item count and the formatted total', () => {
    useCartMock.mockReturnValue({
      cartItems: [{ currency: 'PEN' }],
      totalItems: 3,
      totalPrice: 45.5,
      setIsCartOpen,
    });

    render(<CatalogCartPill />);

    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getByText('S/ 45.50')).toBeDefined();
  });

  it('opens the cart drawer when clicked', () => {
    useCartMock.mockReturnValue({
      cartItems: [{ currency: 'PEN' }],
      totalItems: 1,
      totalPrice: 10,
      setIsCartOpen,
    });

    render(<CatalogCartPill />);
    fireEvent.click(screen.getByRole('button', { name: /Abrir carrito/ }));

    expect(setIsCartOpen).toHaveBeenCalledWith(true);
  });

  it('is disabled and inert when the cart is empty', () => {
    useCartMock.mockReturnValue({
      cartItems: [],
      totalItems: 0,
      totalPrice: 0,
      setIsCartOpen,
    });

    render(<CatalogCartPill />);
    const button = screen.getByRole('button', { name: 'Carrito vacío' }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(setIsCartOpen).not.toHaveBeenCalled();
  });
});
