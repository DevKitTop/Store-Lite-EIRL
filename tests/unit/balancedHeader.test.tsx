import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { setIsCartOpenMock } = vi.hoisted(() => ({ setIsCartOpenMock: vi.fn() }));

vi.mock('@/features/storage/context/CartContext', () => ({
  useCart: () => ({ totalItems: 2, setIsCartOpen: setIsCartOpenMock }),
}));
vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: ({ children }: { children: string }) => <span>{children}</span>,
}));

import { BalancedHeader } from '@/app/[slug]/(app)/components/BalancedHeader';
import { StorefrontThemeToggleContext } from '@/app/[slug]/(app)/components/ThemeToggle';

describe('BalancedHeader', () => {
  it('shows logo, search, cart, and theme controls without navigation buttons', () => {
    render(
      <StorefrontThemeToggleContext.Provider value={{ currentScheme: 'light', onToggle: vi.fn() }}>
        <BalancedHeader
          business={{ name: 'Test Store', logoUrl: null }}
          searchQuery=""
          onSearchChange={vi.fn()}
          onSearchActivate={vi.fn()}
        />
      </StorefrontThemeToggleContext.Provider>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText('Test Store')).toBeDefined();
    expect(within(header).getByRole('searchbox', { name: 'Buscar productos' })).toBeDefined();
    expect(
      within(header)
        .getByRole('button', { name: 'Buscar productos' })
        .getAttribute('aria-expanded'),
    ).toBe('false');
    expect(
      within(header).getByRole('button', { name: 'Abrir carrito (2 artículos)' }),
    ).toBeDefined();
    expect(within(header).getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeDefined();
    expect(within(header).queryByRole('navigation')).toBeNull();
    expect(within(header).queryByRole('button', { name: 'Productos' })).toBeNull();
  });

  it('opens the cart and activates product search', () => {
    const onSearchActivate = vi.fn();
    const onSearchChange = vi.fn();

    render(
      <StorefrontThemeToggleContext.Provider value={{ currentScheme: 'light', onToggle: vi.fn() }}>
        <BalancedHeader
          business={{ name: 'Test Store', logoUrl: null }}
          searchQuery=""
          onSearchChange={onSearchChange}
          onSearchActivate={onSearchActivate}
        />
      </StorefrontThemeToggleContext.Provider>,
    );

    const searchButton = screen.getByRole('button', { name: 'Buscar productos' });
    fireEvent.click(searchButton);
    expect(searchButton.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar productos' }), {
      target: { value: 'zapatos' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir carrito (2 artículos)' }));

    expect(onSearchChange).toHaveBeenCalledWith('zapatos');
    expect(onSearchActivate).toHaveBeenCalled();
    expect(setIsCartOpenMock).toHaveBeenCalledWith(true);
  });
});
