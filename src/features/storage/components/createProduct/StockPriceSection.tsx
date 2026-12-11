'use client';

import { TextField } from '@/shared/components/ui/inputs/TextField';
import React, { useEffect } from 'react';

interface StockPriceSectionProps {
  stock: string;
  price: string;
  secondPrice: string;
  currencySymbol: string;
  stockError?: string;
  priceError?: string;
  hasPayments?: boolean;
  focusStock?: boolean;
  onStockChange: (value: string) => void;
  onPriceChange: (value: string) => void;
  onSecondPriceChange: (value: string) => void;
}

const LOCKED_NOTICE =
  'Este campo está bloqueado porque el negocio/producto tiene pagos registrados.';

export const StockPriceSection = ({
  stock,
  price,
  secondPrice,
  currencySymbol,
  stockError,
  priceError,
  hasPayments = false,
  focusStock = false,
  onStockChange,
  onPriceChange,
  onSecondPriceChange,
}: StockPriceSectionProps) => {
  useEffect(() => {
    if (!focusStock) return;

    const stockField = document.getElementById('storage-stock-field');
    if (!stockField) return;

    const input = stockField.shadowRoot?.querySelector('input');
    if (input) {
      input.focus();
      input.select();
    } else {
      stockField.focus();
    }
  }, [focusStock]);

  return (
    <div className="form-section">
      <p className="form-section-title">Inventario y Precio</p>
      <div className="form-fields form-row-2">
        <TextField
          id="storage-stock-field"
          label="Stock *"
          variant="outlined"
          type="number"
          min={0}
          value={stock}
          error={!!stockError}
          errorText={stockError}
          supportingText={!stockError ? 'Unidades disponibles' : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onStockChange(e.target.value)}
          style={{ flex: 1 }}
        />
        <TextField
          label="Precio *"
          variant="outlined"
          prefixText={currencySymbol}
          type="number"
          min={0}
          step="0.01"
          value={price}
          error={!!priceError}
          errorText={priceError}
          disabled={hasPayments}
          supportingText={!priceError && !hasPayments ? 'Por unidad' : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onPriceChange(e.target.value)}
          style={{ flex: 1 }}
        />
      </div>
      <div className="form-fields" style={{ marginTop: '16px' }}>
        <div style={{ width: '100%' }}>
          <TextField
            label="Precio de Oferta (Opcional)"
            variant="outlined"
            prefixText={currencySymbol}
            type="number"
            min={0}
            step="0.01"
            value={secondPrice}
            disabled={hasPayments}
            supportingText={
              !hasPayments ? 'Si se llena, se mostrará como precio rebajado' : undefined
            }
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              onSecondPriceChange(e.target.value)
            }
            style={{ width: '100%' }}
          />
          {hasPayments && <p className="form-locked-notice">{LOCKED_NOTICE}</p>}
        </div>
      </div>
    </div>
  );
};
