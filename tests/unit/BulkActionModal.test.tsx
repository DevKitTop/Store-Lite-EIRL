import { BulkActionModal } from '@/features/storage/components/BulkActionModal';
import type { Product } from '@/features/storage/data';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
  Select: ({
    label,
    value,
    options,
    onInput,
  }: {
    label?: string;
    value?: string;
    options: { label: string; value: string }[];
    onInput?: (e: { target: { value: string } }) => void;
  }) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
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
  TextField: ({
    label,
    value,
    onInput,
    onChange,
  }: {
    label?: string;
    value?: string;
    onInput?: (e: React.FormEvent<HTMLInputElement>) => void;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        value={value ?? ''}
        onInput={onInput}
        onChange={onChange}
      />
    </label>
  ),
}));

const selectedProducts: Product[] = [
  {
    id: 'p-1',
    name: 'Camisa',
    category: 'Ropa',
    stock: 0,
    price: '50',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
  },
  {
    id: 'p-2',
    name: 'Pantalón',
    category: 'Ropa',
    stock: 12,
    price: '80',
    currency: 'PEN',
    status: 'NO ACTIVO',
    image: '',
  },
];

describe('BulkActionModal', () => {
  it('disables submit until a status is selected and submits status change', () => {
    const onConfirm = vi.fn();

    render(
      <BulkActionModal
        open
        action="status"
        selectedProducts={selectedProducts}
        categories={['Ropa', 'Calzado']}
        isSubmitting={false}
        error={null}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText(/2 productos seleccionados/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Nuevo estado')).toHaveValue('__UNSELECTED__');
    const submitButton = screen.getByRole('button', { name: 'Aplicar cambios' });
    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nuevo estado'), { target: { value: 'NO ACTIVO' } });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    expect(onConfirm).toHaveBeenCalledWith({ type: 'status', status: 'NO ACTIVO' });
  });

  it('disables submit until a category is selected and supports clearing category', () => {
    const onConfirm = vi.fn();

    render(
      <BulkActionModal
        open
        action="category"
        selectedProducts={selectedProducts}
        categories={['Ropa', 'Calzado']}
        isSubmitting={false}
        error={null}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByLabelText('Nueva categoría')).toHaveValue('__UNSELECTED__');
    const submitButton = screen.getByRole('button', { name: 'Aplicar cambios' });
    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Nueva categoría'), { target: { value: 'Calzado' } });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);
    expect(onConfirm).toHaveBeenCalledWith({ type: 'category', categoryName: 'Calzado' });

    fireEvent.change(screen.getByLabelText('Nueva categoría'), { target: { value: '__NONE__' } });
    fireEvent.click(submitButton);
    expect(onConfirm).toHaveBeenCalledWith({ type: 'category', categoryName: null });
  });

  it('shows previous stock values, disables empty input, and treats 0 as a valid stock value', () => {
    const onConfirm = vi.fn();

    render(
      <BulkActionModal
        open
        action="stock"
        selectedProducts={selectedProducts}
        categories={['Ropa']}
        isSubmitting={false}
        error={null}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Camisa')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Pantalón')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    const submitButton = screen.getByRole('button', { name: 'Aplicar cambios' });
    expect(submitButton).toBeDisabled();

    fireEvent.input(screen.getByLabelText('Nuevo stock fijo *'), { target: { value: '0' } });
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    expect(onConfirm).toHaveBeenCalledWith({ type: 'stock', stock: 0 });
  });
});
