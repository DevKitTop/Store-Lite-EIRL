import { ExportModal } from '@/features/storage/components/ExportModal';
import type { Product } from '@/features/storage/data';
import type * as ExportPdfModule from '@/features/storage/utils/exportPdf';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockExportProductsToExcel, mockGetSellerExportReport, mockOpenPrintDocument } = vi.hoisted(
  () => ({
    mockExportProductsToExcel: vi.fn(),
    mockGetSellerExportReport: vi.fn(),
    mockOpenPrintDocument: vi.fn(() => true),
  }),
);

vi.mock('@/features/storage/utils/exportExcel', () => ({
  exportProductsToExcel: mockExportProductsToExcel,
}));

vi.mock('@/features/storage/actions/exportReport', () => ({
  getSellerExportReport: mockGetSellerExportReport,
}));

vi.mock('@/features/storage/utils/exportPdf', async () => {
  const actual = await vi.importActual<typeof ExportPdfModule>(
    '@/features/storage/utils/exportPdf',
  );
  return {
    ...actual,
    openPrintDocument: mockOpenPrintDocument,
  };
});

vi.mock('@/features/storage/context/CurrencyContext', () => ({
  useCurrency: () => ({ symbol: 'S/' }),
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
  Checkbox: ({
    checked,
    disabled,
    onChange,
  }: {
    checked?: boolean;
    disabled?: boolean;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) => <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />,
  Select: ({
    label,
    value,
    disabled,
    options,
    onInput,
  }: {
    label?: string;
    value?: string;
    disabled?: boolean;
    options: { label: string; value: string }[];
    onInput?: (e: { target: { value: string } }) => void;
  }) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onInput?.({ target: { value: e.target.value } })}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  ),
  DatePicker: ({
    label,
    value,
    disabled,
    onChange,
  }: {
    label?: string;
    value?: Date | null;
    disabled?: boolean;
    onChange?: (date: Date) => void;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        type="date"
        disabled={disabled}
        value={value ? value.toISOString().slice(0, 10) : ''}
        onChange={(e) => {
          if (e.target.value) onChange?.(new Date(`${e.target.value}T00:00:00.000Z`));
        }}
      />
    </label>
  ),
}));

vi.mock('@/shared/components/ui/feedback/Progress', () => ({
  CircularProgress: () => <div role="progressbar" aria-label="Cargando" />,
}));

const products: Product[] = [
  {
    id: 'p-1',
    name: 'Camisa',
    category: 'Ropa',
    stock: 10,
    price: '50',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
  },
  {
    id: 'p-2',
    name: 'Zapatilla',
    category: 'Calzado',
    stock: 0,
    price: '120',
    currency: 'PEN',
    status: 'NO ACTIVO',
    image: '',
  },
];

describe('ExportModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('downloads multi-sheet Excel when Excel mode is confirmed', () => {
    render(<ExportModal open slug="shop" products={products} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Descargar Excel' }));

    expect(mockExportProductsToExcel).toHaveBeenCalledWith(products, 'shop');
  });

  it('filters customer catalog PDF with category (including empty ones), stock, and status checks', async () => {
    render(
      <ExportModal
        open
        slug="shop"
        businessName="Store Girl"
        businessLogoUrl="https://example.com/logo.png"
        categories={['Ropa', 'Calzado', 'Accesorios']}
        products={products}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: /PDF Catálogo/i }));

    expect(screen.getByLabelText('Accesorios')).toBeInTheDocument();
    expect(screen.getByText(/1 producto coincide/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Solo productos con stock (> 0)'));
    fireEvent.click(screen.getByLabelText('Incluir sin publicar'));
    expect(screen.getByText(/2 productos coinciden/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Generar PDF Catálogo' }));
    await waitFor(() => expect(mockOpenPrintDocument).toHaveBeenCalledTimes(1));
  });

  it('fetches seller metrics with date range, disables tabs while loading, and opens printable seller PDF', async () => {
    let resolveReport!: (value: unknown) => void;
    mockGetSellerExportReport.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveReport = resolve;
      }),
    );

    render(
      <ExportModal
        open
        slug="shop"
        businessCreatedAt="2026-11-01T00:00:00.000Z"
        products={products}
        onClose={vi.fn()}
      />,
    );

    const excelTab = screen.getByRole('tab', { name: /Excel/i });
    const catalogTab = screen.getByRole('tab', { name: /PDF Catálogo/i });
    const sellerTab = screen.getByRole('tab', { name: /PDF Seller/i });

    fireEvent.click(sellerTab);
    expect(screen.getByLabelText('Gráfico de ventas en general')).toBeInTheDocument();
    expect(screen.getByLabelText('Gráfico de ventas por categoría')).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toBeDisabled();
    expect(screen.getByLabelText('Hasta')).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Rango de fechas'), { target: { value: 'custom' } });
    expect(screen.getByLabelText('Desde')).toBeEnabled();
    expect(screen.getByLabelText('Hasta')).toBeEnabled();

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-10' } });

    fireEvent.click(screen.getByRole('button', { name: 'Generar PDF Seller' }));

    expect(excelTab).toBeDisabled();
    expect(catalogTab).toBeDisabled();
    expect(sellerTab).toBeDisabled();

    resolveReport({
      success: true,
      report: {
        generatedAt: '2026-12-10T15:00:00.000Z',
        periodLabel: 'Del 2026-12-01 al 2026-12-10',
        summary: {
          totalProducts: 2,
          activeProducts: 1,
          totalStock: 10,
          totalUnitsSold: 4,
          totalSalesEvents: 1,
        },
        salesByDate: [{ date: '2026-12-10', unitsSold: 4, salesCount: 1 }],
        salesByCategory: [{ category: 'Ropa', unitsSold: 4 }],
        topSelling: [{ productId: 'p-1', title: 'Camisa', stock: 10, unitsSold: 4 }],
        leastSelling: [{ productId: 'p-2', title: 'Zapatilla', stock: 0, unitsSold: 0 }],
        newProducts: [
          { productId: 'p-1', title: 'Camisa', stock: 10, createdAt: '2026-12-10T10:00:00.000Z' },
        ],
      },
    });

    await waitFor(() =>
      expect(mockGetSellerExportReport).toHaveBeenCalledWith('shop', {
        rangePreset: 'custom',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
      }),
    );
    await waitFor(() => expect(mockOpenPrintDocument).toHaveBeenCalledTimes(1));
  });
});
