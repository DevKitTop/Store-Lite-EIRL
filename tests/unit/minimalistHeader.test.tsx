import { MinimalistHeader } from '@/app/[slug]/(app)/components/MinimalistHeader';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { setIsCartOpen } = vi.hoisted(() => ({ setIsCartOpen: vi.fn() }));

vi.mock('@/features/storage/context/CartContext', () => ({
  useCart: () => ({ totalItems: 2, setIsCartOpen }),
}));
vi.mock('next/image', () => ({
  default: () => null,
}));

const business = {
  name: 'EA Tech Solutions',
  logoUrl: '/logo.png',
} as never;

function createProps(overrides: Record<string, unknown> = {}) {
  return {
    business,
    activeTab: 'products',
    onTabChange: vi.fn(),
    searchQuery: '',
    onSearchChange: vi.fn(),
    onProductsClick: vi.fn(),
    ...overrides,
  };
}

describe('MinimalistHeader', () => {
  it('renders the brand, navigation, search and cart', () => {
    render(<MinimalistHeader {...createProps()} />);

    expect(screen.getByText('EA Tech Solutions')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Productos' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Nosotros' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Ofertas' })).toBeNull();
    expect(screen.getByTestId('minimalist-search')).toBeDefined();
    expect(screen.getByRole('button', { name: /Abrir carrito/ })).toBeDefined();

    const actions = screen.getByTestId('minimalist-header-actions');
    expect(actions.contains(screen.getByTestId('minimalist-search'))).toBe(true);
    expect(actions.contains(screen.getByRole('button', { name: /Abrir carrito/ }))).toBe(true);
    expect(actions.contains(screen.getByRole('navigation'))).toBe(false);
  });

  it('changes tabs and forwards the search query', () => {
    const onTabChange = vi.fn();
    const onSearchChange = vi.fn();
    render(<MinimalistHeader {...createProps({ onTabChange, onSearchChange })} />);

    fireEvent.click(screen.getByRole('button', { name: 'Nosotros' }));
    expect(onTabChange).toHaveBeenCalledWith('about');

    const searchButton = screen.getByRole('button', { name: 'Buscar productos' });
    fireEvent.click(searchButton);
    expect(searchButton.getAttribute('aria-expanded')).toBe('true');
    expect(onTabChange).toHaveBeenCalledWith('products');

    const search = screen.getByTestId('minimalist-search');
    fireEvent.change(search, { target: { value: 'pc' } });
    expect(onSearchChange).toHaveBeenCalledWith('pc');
  });

  it('opens the cart', () => {
    render(<MinimalistHeader {...createProps()} />);
    fireEvent.click(screen.getByRole('button', { name: /Abrir carrito/ }));
    expect(setIsCartOpen).toHaveBeenCalledWith(true);
  });
});
