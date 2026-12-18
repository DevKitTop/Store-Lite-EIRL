import { StockPriceSection } from '@/features/storage/components/createProduct/StockPriceSection';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/shared/components/ui/inputs/TextField', () => ({
  TextField: ({
    id,
    label,
    type,
    value,
  }: {
    id?: string;
    label?: string;
    type?: string;
    value?: string | number;
  }) => (
    <label>
      {label}
      <input id={id} type={type} value={value ?? ''} readOnly />
    </label>
  ),
}));

describe('StockPriceSection', () => {
  it('focuses the stock field when opened for restocking', () => {
    render(
      <StockPriceSection
        stock="5"
        price="20"
        secondPrice=""
        currencySymbol="S/"
        focusStock
        onStockChange={vi.fn()}
        onPriceChange={vi.fn()}
        onSecondPriceChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Stock *')).toHaveFocus();
  });
});
