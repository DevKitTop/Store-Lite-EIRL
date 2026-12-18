import { ProductTable } from '@/features/storage/components/ProductTable';
import type { Product } from '@/features/storage/data';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'shop' }),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/storage/context/CurrencyContext', () => ({
  useCurrency: () => ({ symbol: 'S/' }),
}));

vi.mock('@app/[slug]/(app)/context/PermissionsContext', () => ({
  usePermissions: () => ({ can: () => true, isOwner: false }),
}));

vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: () => null,
  Icon: ({ children }: { children: string }) => <span>{children}</span>,
  IconButton: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock('@app/[slug]/(app)/components/ProductPreviewSheet', () => ({
  default: () => null,
}));

vi.mock('@/features/storage/components/product-table/EmptyState', () => ({
  EmptyState: () => null,
}));

vi.mock('@/features/storage/components/product-table/ProductActionsMenu', () => ({
  ProductActionsMenu: () => null,
}));

vi.mock('@/features/storage/components/product-table/TableHeader', () => ({
  TableHeader: ({ label }: { label: string }) => <th>{label}</th>,
}));

const products: Product[] = [
  {
    id: '12345678-1234-1234-1234-123456789abc',
    externalCode: 'EXT-001',
    name: 'Camisa',
    category: 'Ropa',
    stock: 5,
    price: '50',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
    brand: 'Casa Norte',
    metadata: { sku: 'CAM-001' },
  },
  {
    id: 'abcdef12-9876-1234-1234-123456789012',
    name: 'Pantalón',
    category: 'Ropa',
    stock: 25,
    price: '80',
    currency: 'PEN',
    status: 'NO ACTIVO',
    image: '',
  },
];

function renderTable(overrides: Partial<React.ComponentProps<typeof ProductTable>> = {}) {
  const props: React.ComponentProps<typeof ProductTable> = {
    products,
    sortConfig: null,
    onSort: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onStatusToggle: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return { ...render(<ProductTable {...props} />), props };
}

describe('ProductTable', () => {
  it('selects one or all products visible on the current page and triggers bulk actions', () => {
    const onBulkAction = vi.fn();
    renderTable({ onBulkAction });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Camisa' }));
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('seleccionado')).toBeInTheDocument();
    expect(
      screen.getByRole('toolbar', { name: 'Acciones para productos seleccionados' }),
    ).toBeVisible();

    const statusButton = screen.getByRole('button', { name: /Cambiar estado/ });
    const categoryButton = screen.getByRole('button', { name: /Cambiar categoría/ });
    const stockButton = screen.getByRole('button', { name: /Ajustar stock/ });

    expect(statusButton).toBeEnabled();
    expect(categoryButton).toBeEnabled();
    expect(stockButton).toBeEnabled();

    fireEvent.click(stockButton);
    expect(onBulkAction).toHaveBeenCalledWith('stock', [products[0]]);

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Seleccionar todos los productos de esta página' }),
    );
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('seleccionados')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Deseleccionar' }));
    expect(
      screen.queryByRole('toolbar', { name: 'Acciones para productos seleccionados' }),
    ).toBeNull();
  });

  it('shows product code and opens edit from the restock action', () => {
    const { props } = renderTable();

    expect(screen.getByText('Código: EXT-001')).toBeInTheDocument();
    expect(screen.queryByText('Marca: Casa Norte')).not.toBeInTheDocument();
    expect(screen.getAllByText('Sin imagen')).toHaveLength(2);
    expect(screen.getByText('ABCDEF12')).toHaveAttribute(
      'title',
      'abcdef12-9876-1234-1234-123456789012',
    );
    expect(screen.getByText('5')).toHaveClass('stock-value');
    expect(screen.getByText('Stock bajo')).toHaveClass('stock-state', 'stock-low');
    expect(screen.getByText('25')).toHaveClass('stock-value');
    expect(document.querySelector('.product-img.placeholder')).toHaveStyle({
      background: 'var(--md-sys-color-surface-container-high)',
    });

    fireEvent.click(screen.getAllByRole('button', { name: /\+ Reponer/ })[0]);
    expect(props.onEdit).toHaveBeenCalledWith(products[0], { focusStock: true });
  });

  it('shows a loading state while the inline status update is pending', async () => {
    let finishUpdate: (() => void) | undefined;
    const onStatusToggle = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishUpdate = resolve;
        }),
    );
    renderTable({ onStatusToggle });

    const statusSwitch = screen.getByRole('switch', { name: 'Desactivar Camisa' });
    fireEvent.click(statusSwitch);

    expect(onStatusToggle).toHaveBeenCalledWith(products[0], false);
    expect(statusSwitch).toBeDisabled();
    expect(statusSwitch).toHaveAttribute('aria-busy', 'true');
    expect(statusSwitch.querySelector('.status-switch-spinner')).toBeNull();

    finishUpdate?.();
    await waitFor(() => expect(statusSwitch).not.toBeDisabled());
  });
});
