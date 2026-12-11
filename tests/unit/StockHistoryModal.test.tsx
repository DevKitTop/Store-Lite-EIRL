import { StockHistoryModal } from '@/features/storage/components/StockHistoryModal';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetStockHistory } = vi.hoisted(() => ({
  mockGetStockHistory: vi.fn(),
}));

vi.mock('@/features/storage/actions/stockHistory', () => ({
  getStockHistory: mockGetStockHistory,
}));

vi.mock('@/shared/components/ui', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div role="dialog">{children}</div> : null,
  Icon: ({ children }: { children: string }) => <span>{children}</span>,
}));

vi.mock('@/shared/components/ui/feedback/Progress', () => ({
  CircularProgress: () => <div role="progressbar" aria-label="Cargando" />,
}));

describe('StockHistoryModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads and renders stock movements with filter switching', async () => {
    mockGetStockHistory
      .mockResolvedValueOnce({
        success: true,
        total: 2,
        page: 1,
        totalPages: 1,
        items: [
          {
            id: 'audit-1',
            productId: 'p-1',
            productTitle: 'Camisa',
            productImage: 'https://example.com/camisa.jpg',
            source: 'bulk',
            previousStock: 5,
            newStock: 20,
            delta: 15,
            actorLabel: 'Ana Pérez',
            createdAt: '2026-12-10T14:00:00.000Z',
          },
          {
            id: 'sale-1-0',
            productId: 'p-2',
            productTitle: 'Pantalón',
            productImage: null,
            source: 'sale',
            previousStock: null,
            newStock: null,
            delta: -2,
            actorLabel: 'Venta online',
            createdAt: '2026-12-10T13:00:00.000Z',
          },
        ],
      })
      .mockResolvedValueOnce({
        success: true,
        total: 1,
        page: 1,
        totalPages: 1,
        items: [
          {
            id: 'sale-1-0',
            productId: 'p-2',
            productTitle: 'Pantalón',
            source: 'sale',
            previousStock: null,
            newStock: null,
            delta: -2,
            actorLabel: 'Venta online',
            createdAt: '2026-12-10T13:00:00.000Z',
          },
        ],
      });

    render(<StockHistoryModal open slug="shop" onClose={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Camisa')).toBeInTheDocument());
    expect(screen.getByRole('img', { name: 'Camisa' })).toHaveAttribute(
      'src',
      'https://example.com/camisa.jpg',
    );
    expect(screen.getByRole('link', { name: /Camisa/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/product/p-1'),
    );
    expect(screen.getByText('Stock: 5 → 20')).toBeInTheDocument();
    expect(screen.getByText('+15 u.')).toBeInTheDocument();
    expect(screen.getByText('Responsable: Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText('Pantalón')).toBeInTheDocument();
    expect(screen.getByText('-2 u.')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Stock' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ventas' }));

    await waitFor(() =>
      expect(mockGetStockHistory).toHaveBeenLastCalledWith('shop', {
        filter: 'sales',
        page: 1,
        pageSize: 15,
      }),
    );
  });

  it('shows empty state when there are no movements', async () => {
    mockGetStockHistory.mockResolvedValueOnce({
      success: true,
      total: 0,
      page: 1,
      totalPages: 1,
      items: [],
    });

    render(<StockHistoryModal open slug="shop" onClose={vi.fn()} />);

    await waitFor(() =>
      expect(screen.getByText(/Aún no hay movimientos de stock registrados/i)).toBeInTheDocument(),
    );
  });
});
