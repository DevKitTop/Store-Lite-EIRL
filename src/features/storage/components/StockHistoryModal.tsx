'use client';

import { Button, Dialog, Icon } from '@/shared/components/ui';
import { CircularProgress } from '@/shared/components/ui/feedback/Progress';
import { getBusinessPath } from '@/shared/utils/url';
import { useEffect, useState } from 'react';
import {
  getStockHistory,
  type StockHistoryFilter,
  type StockHistoryItem,
  type StockHistorySource,
} from '../actions/stockHistory';

interface StockHistoryModalProps {
  open: boolean;
  slug: string;
  onClose: () => void;
}

const PAGE_SIZE = 15;

const FILTER_OPTIONS: { id: StockHistoryFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'adjustments', label: 'Stock' },
  { id: 'sales', label: 'Ventas' },
];

function getSourceMeta(source: StockHistorySource): { label: string; icon: string } {
  switch (source) {
    case 'create':
      return { label: 'Creación', icon: 'add_circle' };
    case 'edit':
      return { label: 'Edición', icon: 'edit' };
    case 'bulk':
      return { label: 'Ajuste masivo', icon: 'tune' };
    case 'import':
      return { label: 'Importación', icon: 'upload_file' };
    case 'sale':
      return { label: 'Venta online', icon: 'shopping_bag' };
  }
}

function formatMovementDate(isoDate: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(isoDate));
}

function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta} u.` : `${delta} u.`;
}

function getDeltaClassName(delta: number): string {
  if (delta > 0) return 'is-positive';
  if (delta < 0) return 'is-negative';
  return '';
}

export const StockHistoryModal = ({ open, slug, onClose }: StockHistoryModalProps) => {
  const [filter, setFilter] = useState<StockHistoryFilter>('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StockHistoryItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !slug) return;

    let cancelled = false;

    async function loadHistory() {
      setIsLoading(true);
      setError(null);
      try {
        const result = await getStockHistory(slug, { filter, page, pageSize: PAGE_SIZE });
        if (cancelled) return;
        if (!result.success) {
          setError(result.error || 'No se pudo cargar el historial de stock');
          setItems([]);
          return;
        }
        setItems(result.items);
        setTotalPages(result.totalPages);
      } catch (err: unknown) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar el historial de stock');
        setItems([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [open, slug, filter, page]);

  if (!open) return null;

  return (
    <Dialog open={open} onClose={onClose}>
      <div slot="headline">Historial de stock</div>
      <div slot="content" className="stock-history-content">
        <div className="stock-history-filters" role="group" aria-label="Filtrar movimientos">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`stock-history-chip ${filter === opt.id ? 'is-active' : ''}`}
              onClick={() => {
                setFilter(opt.id);
                setPage(1);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {isLoading && (
          <div className="stock-history-empty" role="status" aria-live="polite">
            <CircularProgress indeterminate />
            <p>Cargando movimientos...</p>
          </div>
        )}

        {!isLoading && error && (
          <p className="bulk-modal-error" role="alert">
            {error}
          </p>
        )}

        {!isLoading && !error && items.length === 0 && (
          <div className="stock-history-empty">
            <Icon>history</Icon>
            <p>Aún no hay movimientos de stock registrados.</p>
          </div>
        )}

        {!isLoading && !error && items.length > 0 && (
          <ul className="stock-history-list">
            {items.map((item) => {
              const sourceMeta = getSourceMeta(item.source);
              const productHref = item.productId
                ? getBusinessPath(slug, `/product/${item.productId}`)
                : null;

              return (
                <li key={item.id} className="stock-history-row">
                  <div className="stock-history-thumb">
                    {item.productImage ? (
                      <img src={item.productImage} alt={item.productTitle} />
                    ) : (
                      <Icon>inventory_2</Icon>
                    )}
                  </div>
                  <div className="stock-history-main">
                    {productHref ? (
                      <a
                        href={productHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="stock-history-product-link"
                        title="Ver producto en tienda"
                      >
                        <span className="stock-history-product">{item.productTitle}</span>
                        <Icon>open_in_new</Icon>
                      </a>
                    ) : (
                      <span className="stock-history-product">{item.productTitle}</span>
                    )}
                    <div className="stock-history-meta-rows">
                      <div className="stock-history-meta-row">
                        <span className={`stock-history-badge source-${item.source}`}>
                          <Icon>{sourceMeta.icon}</Icon>
                          {sourceMeta.label}
                        </span>
                      </div>
                      <div className="stock-history-meta-row">
                        <Icon>person</Icon>
                        <span>Responsable: {item.actorLabel}</span>
                      </div>
                      <div className="stock-history-meta-row">
                        <Icon>schedule</Icon>
                        <span>Fecha: {formatMovementDate(item.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="stock-history-numbers">
                    <span className={`stock-history-delta ${getDeltaClassName(item.delta)}`}>
                      {formatDelta(item.delta)}
                    </span>
                    <span className="stock-history-range">
                      {item.previousStock !== null && item.newStock !== null
                        ? `Stock: ${item.previousStock} → ${item.newStock}`
                        : 'Stock descontado'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!isLoading && !error && totalPages > 1 && (
          <div className="stock-history-pagination">
            <Button
              variant="text"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <span>
              Página {page} de {totalPages}
            </span>
            <Button
              variant="text"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Siguiente
            </Button>
          </div>
        )}
      </div>
      <div slot="actions">
        <Button variant="filled" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    </Dialog>
  );
};
