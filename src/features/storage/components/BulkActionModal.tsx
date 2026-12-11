'use client';

import { Button, Dialog, Icon, Select, TextField } from '@/shared/components/ui';
import { getMaterialSelectValue, type MaterialSelectEvent } from '@/shared/utils';
import { useState } from 'react';
import type { BulkUpdatePayload } from '../actions/bulkProducts';
import type { Product } from '../data';

export type BulkActionType = 'status' | 'category' | 'stock';

interface BulkActionModalProps {
  open: boolean;
  action: BulkActionType | null;
  selectedProducts: Product[];
  categories: string[];
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (payload: BulkUpdatePayload) => Promise<void> | void;
}

function getActionTitle(action: BulkActionType): string {
  switch (action) {
    case 'status':
      return 'Cambiar estado masivo';
    case 'category':
      return 'Cambiar categoría masiva';
    case 'stock':
      return 'Ajustar stock masivo';
  }
}

const MAX_STOCK_PREVIEW_ITEMS = 8;

interface BulkActionModalBodyProps {
  action: BulkActionType;
  selectedProducts: Product[];
  categories: string[];
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (payload: BulkUpdatePayload) => Promise<void> | void;
}

const UNSELECTED_VALUE = '__UNSELECTED__';
const NO_CATEGORY_VALUE = '__NONE__';

function isStockInputValid(value: string): boolean {
  if (value.trim() === '') return false;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0;
}

const BulkActionModalBody = ({
  action,
  selectedProducts,
  categories,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: BulkActionModalBodyProps) => {
  const [statusValue, setStatusValue] = useState<string>(UNSELECTED_VALUE);
  const [categoryValue, setCategoryValue] = useState<string>(UNSELECTED_VALUE);
  const [stockValue, setStockValue] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const count = selectedProducts.length;
  const countLabel = count === 1 ? '1 producto seleccionado' : `${count} productos seleccionados`;

  const isActionReady =
    (action === 'status' && (statusValue === 'ACTIVO' || statusValue === 'NO ACTIVO')) ||
    (action === 'category' && categoryValue !== UNSELECTED_VALUE && categoryValue !== '') ||
    (action === 'stock' && isStockInputValid(stockValue));

  const handleSubmit = () => {
    setValidationError(null);

    if (action === 'status') {
      if (statusValue !== 'ACTIVO' && statusValue !== 'NO ACTIVO') {
        setValidationError('Selecciona un estado');
        return;
      }
      void onConfirm({ type: 'status', status: statusValue });
      return;
    }

    if (action === 'category') {
      if (categoryValue === UNSELECTED_VALUE || categoryValue === '') {
        setValidationError('Selecciona una categoría');
        return;
      }
      void onConfirm({
        type: 'category',
        categoryName: categoryValue === NO_CATEGORY_VALUE ? null : categoryValue,
      });
      return;
    }

    if (!isStockInputValid(stockValue)) {
      setValidationError('Ingresa un número entero igual o mayor a 0');
      return;
    }

    void onConfirm({ type: 'stock', stock: Number(stockValue) });
  };

  const previewProducts = selectedProducts.slice(0, MAX_STOCK_PREVIEW_ITEMS);
  const remainingCount = selectedProducts.length - previewProducts.length;
  const activeError = validationError || error;

  return (
    <>
      <div slot="headline">{getActionTitle(action)}</div>
      <div slot="content" className="bulk-modal-content">
        <div className="bulk-modal-warning" role="note">
          <Icon>warning</Icon>
          <span>
            Vas a modificar <strong>{countLabel}</strong>. Este cambio se aplicará a todos a la vez.
          </span>
        </div>

        {action === 'status' && (
          <Select
            label="Nuevo estado"
            value={statusValue}
            onInput={(e: MaterialSelectEvent) => {
              const next = getMaterialSelectValue(e);
              if (next === 'ACTIVO' || next === 'NO ACTIVO') {
                setStatusValue(next);
              } else {
                setStatusValue(UNSELECTED_VALUE);
              }
            }}
            options={[
              { label: 'Sin valor', value: UNSELECTED_VALUE },
              { label: 'Activo (Publicado)', value: 'ACTIVO' },
              { label: 'Sin publicar (No activo)', value: 'NO ACTIVO' },
            ]}
          />
        )}

        {action === 'category' && (
          <Select
            label="Nueva categoría"
            value={categoryValue}
            onInput={(e: MaterialSelectEvent) => setCategoryValue(getMaterialSelectValue(e))}
            options={[
              { label: 'Sin valor', value: UNSELECTED_VALUE },
              { label: 'Sin categoría', value: NO_CATEGORY_VALUE },
              ...categories.map((name) => ({ label: name, value: name })),
            ]}
          />
        )}

        {action === 'stock' && (
          <>
            <div className="bulk-stock-preview">
              <p className="bulk-stock-preview-title">
                Stock actual de referencia (se reemplazará por el nuevo valor fijo):
              </p>
              <ul className="bulk-stock-preview-list">
                {previewProducts.map((product) => (
                  <li key={product.id} className="bulk-stock-preview-item">
                    <span className="bulk-stock-preview-name">{product.name}</span>
                    <span className="bulk-stock-preview-value">{product.stock}</span>
                  </li>
                ))}
              </ul>
              {remainingCount > 0 && (
                <p className="bulk-stock-preview-more">
                  y {remainingCount} {remainingCount === 1 ? 'producto más' : 'productos más'}...
                </p>
              )}
            </div>

            <TextField
              label="Nuevo stock fijo *"
              variant="outlined"
              type="number"
              min={0}
              step="1"
              value={stockValue}
              onInput={(e: React.FormEvent<HTMLInputElement>) => {
                setStockValue(e.currentTarget.value);
                if (validationError) setValidationError(null);
              }}
            />
          </>
        )}

        {activeError && (
          <p className="bulk-modal-error" role="alert">
            {activeError}
          </p>
        )}
      </div>
      <div slot="actions">
        <Button variant="text" onClick={onClose} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button variant="filled" onClick={handleSubmit} disabled={isSubmitting || !isActionReady}>
          {isSubmitting ? 'Aplicando...' : 'Aplicar cambios'}
        </Button>
      </div>
    </>
  );
};

export const BulkActionModal = ({
  open,
  action,
  selectedProducts,
  categories,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: BulkActionModalProps) => {
  if (!open || !action || selectedProducts.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose}>
      <BulkActionModalBody
        key={`${action}-${selectedProducts.map((p) => p.id).join(',')}`}
        action={action}
        selectedProducts={selectedProducts}
        categories={categories}
        isSubmitting={isSubmitting}
        error={error}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </Dialog>
  );
};
