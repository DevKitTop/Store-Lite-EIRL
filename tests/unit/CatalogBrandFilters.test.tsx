import { CatalogBrandFilters } from '@/app/[slug]/(app)/components/CatalogBrandFilters';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const brandOptions = [
  { id: 'acme', label: 'Acme' },
  { id: 'globex', label: 'Globex' },
];

describe('CatalogBrandFilters', () => {
  it('renders every brand as a square toggle tile', () => {
    render(
      <CatalogBrandFilters
        brandOptions={brandOptions}
        selectedBrands={['acme']}
        onBrandChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Marcas')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Acme' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Globex' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('toggles a brand on click using the existing brand filter callback', () => {
    const onBrandChange = vi.fn();

    render(
      <CatalogBrandFilters
        brandOptions={brandOptions}
        selectedBrands={[]}
        onBrandChange={onBrandChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Globex' }));

    expect(onBrandChange).toHaveBeenCalledWith('globex', true);
  });

  it('turns a selected brand off on click', () => {
    const onBrandChange = vi.fn();

    render(
      <CatalogBrandFilters
        brandOptions={brandOptions}
        selectedBrands={['acme']}
        onBrandChange={onBrandChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Acme' }));

    expect(onBrandChange).toHaveBeenCalledWith('acme', false);
  });

  it('shows the empty state when the store has no brands', () => {
    render(<CatalogBrandFilters brandOptions={[]} selectedBrands={[]} onBrandChange={vi.fn()} />);

    expect(screen.getByText('No hay marcas')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows only the first six brands until "Ver más marcas" is clicked', () => {
    const manyBrands = Array.from({ length: 8 }, (_, index) => ({
      id: `brand-${index}`,
      label: `Brand ${index}`,
    }));

    render(
      <CatalogBrandFilters brandOptions={manyBrands} selectedBrands={[]} onBrandChange={vi.fn()} />,
    );

    expect(screen.getByText('Brand 0')).toBeDefined();
    expect(screen.getByText('Brand 5')).toBeDefined();
    expect(screen.queryByText('Brand 6')).toBeNull();
    expect(screen.queryByText('Brand 7')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ver más marcas' }));

    expect(screen.getByText('Brand 6')).toBeDefined();
    expect(screen.getByText('Brand 7')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }));

    expect(screen.queryByText('Brand 6')).toBeNull();
  });

  it('keeps a selected brand visible past the six-tile limit', () => {
    const manyBrands = Array.from({ length: 8 }, (_, index) => ({
      id: `brand-${index}`,
      label: `Brand ${index}`,
    }));

    render(
      <CatalogBrandFilters
        brandOptions={manyBrands}
        selectedBrands={['brand-7']}
        onBrandChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Brand 7')).toBeDefined();
    expect(screen.queryByText('Brand 6')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver más marcas' })).toBeDefined();
  });

  it('renders the optional title-row action next to the Marcas title', () => {
    render(
      <CatalogBrandFilters
        brandOptions={brandOptions}
        selectedBrands={[]}
        onBrandChange={vi.fn()}
        action={<button type="button" aria-label="Limpiar filtros" />}
      />,
    );

    expect(screen.getByText('Marcas')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeDefined();
  });
});
