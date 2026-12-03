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
    onOffersClick: vi.fn(),
    ...overrides,
  };
}

describe('MinimalistHeader', () => {
  it('renders the brand, navigation, search and cart', () => {
    render(<MinimalistHeader {...createProps()} />);

    expect(screen.getByText('EA Tech Solutions')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Productos' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Nosotros' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Ofertas' })).toBeDefined();
    expect(screen.getByTestId('minimalist-search')).toBeDefined();
    expect(screen.getByRole('button', { name: /Abrir carrito/ })).toBeDefined();
  });

  it('changes tabs and forwards the search query', () => {
    const onTabChange = vi.fn();
    const onSearchChange = vi.fn();
    render(<MinimalistHeader {...createProps({ onTabChange, onSearchChange })} />);

    fireEvent.click(screen.getByRole('button', { name: 'Nosotros' }));
    expect(onTabChange).toHaveBeenCalledWith('about');

    const search = screen.getByTestId('minimalist-search') as HTMLElement & {
      value?: string;
    };
    search.value = 'pc';
    fireEvent.input(search);
    expect(onSearchChange).toHaveBeenCalledWith('pc');
  });

  it('triggers offers and opens the cart', () => {
    const onOffersClick = vi.fn();
    render(<MinimalistHeader {...createProps({ onOffersClick })} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ofertas' }));
    expect(onOffersClick).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Abrir carrito/ }));
    expect(setIsCartOpen).toHaveBeenCalledWith(true);
  });
});
