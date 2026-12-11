'use client';

import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { AlertSnackbar, Icon, IconButton } from '@/shared/components/ui';
import { getBusinessPath } from '@/shared/utils/url';
import ProductPreviewSheet from '@app/[slug]/(app)/components/ProductPreviewSheet';
import { usePermissions } from '@app/[slug]/(app)/context/PermissionsContext';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCurrency } from '../context/CurrencyContext';
import type { Product } from '../data';
import type { SortConfig } from '../hooks/useStorageProducts';
import { formatPrice, parsePriceValue } from '../utils/currency';
import type { BulkActionType } from './BulkActionModal';
import { EmptyState } from './product-table/EmptyState';
import { ProductActionsMenu } from './product-table/ProductActionsMenu';
import { TableHeader } from './product-table/TableHeader';

type MaterialMenuElement = HTMLElement & {
  open: boolean;
  anchorElement?: Element | null;
};

interface ProductTableProps {
  products: Product[];
  sortConfig: SortConfig | null;
  onSort: (key: keyof Product) => void;
  onEdit: (product: Product, options?: { focusStock?: boolean }) => void;
  onDelete: (product: Product) => void;
  onStatusToggle: (product: Product, nextIsActive: boolean) => Promise<void>;
  onBulkAction?: (action: BulkActionType, selectedProducts: Product[]) => void;
  bulkSelectionResetKey?: number;
  visibleExtraColumns?: string[];
}

/** Convierte un Product del storage al formato ProductWithRelations que espera el PreviewSheet */
function toPreviewProduct(sp: Product): ProductWithRelations {
  const media: { mediaUrl: string; displayOrder: number }[] = [];
  if (sp.image) {
    media.push({ mediaUrl: sp.image, displayOrder: 0 });
  }
  if (sp.images) {
    sp.images.forEach((url, i) => {
      const exists = media.some((m) => m.mediaUrl === url);
      if (!exists) {
        media.push({ mediaUrl: url, displayOrder: media.length + i });
      }
    });
  }

  return {
    id: sp.id,
    title: sp.name,
    description: sp.description ?? null,
    price: sp.price,
    secondPrice: sp.secondPrice ?? null,
    stock: sp.stock,
    currency: sp.currency,
    isAvailable: sp.status === 'ACTIVO',
    brand: sp.brand ?? null,
    tags: sp.tags ?? null,
    shippingInfo: sp.shippingInfo ?? null,
    saleStatus: (sp.saleStatus ?? 'NORMAL') as 'MAS_VENDIDO' | 'NUEVO_PRODUCTO' | 'NORMAL',
    slug: sp.seoTitle ?? null,
    seoTitle: sp.seoTitle ?? null,
    seoDescription: sp.seoDescription ?? null,
    stars: 0,
    externalCode: sp.externalCode ?? null,
    displayOrder: 0,
    metadata: sp.metadata ?? null,
    businessId: '',
    categoryId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    category: sp.category ? { id: '', name: sp.category, businessId: '' } : null,
    media,
  } as unknown as ProductWithRelations;
}

function getProductCode(product: Product) {
  const externalCode = product.externalCode?.trim();
  if (externalCode) return externalCode;

  const sku = product.metadata?.sku;
  return typeof sku === 'string' ? sku.trim() || null : null;
}

function getProductLabel(product: Product) {
  const code = getProductCode(product);
  if (code) {
    const label = `Código: ${code}`;
    return { label, title: label };
  }

  return {
    label: product.id.slice(0, 8).toUpperCase(),
    title: product.id,
  };
}

function ProductDetails({ product }: { product: Product }) {
  const productLabel = getProductLabel(product);

  return (
    <div className="product-details">
      <span className="product-code" title={productLabel.title}>
        {productLabel.label}
      </span>
      {!product.image && <span className="product-image-missing">Sin imagen</span>}
    </div>
  );
}

export const ProductTable = ({
  products,
  sortConfig,
  onSort,
  onEdit,
  onDelete,
  onStatusToggle,
  onBulkAction,
  bulkSelectionResetKey = 0,
  visibleExtraColumns = [],
}: ProductTableProps) => {
  const { symbol: currencySymbol } = useCurrency();
  const params = useParams();
  const router = useRouter();
  const businessSlug = params.slug as string;

  const { can, isOwner } = usePermissions();
  const canEditProducts = isOwner || can('products.edit');
  const [menuProduct, setMenuProduct] = useState<Product | null>(null);
  const [copiedAlert, setCopiedAlert] = useState(false);
  const actionsMenuRef = useRef<MaterialMenuElement | null>(null);
  const [rawPreviewProduct, setRawPreviewProduct] = useState<Product | null>(null);
  const [previewSignal, setPreviewSignal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [statusUpdatingIds, setStatusUpdatingIds] = useState<Set<string>>(() => new Set());
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  const selectedVisibleCount = products.filter((product) => selectedIds.has(product.id)).length;
  const allVisibleSelected = products.length > 0 && selectedVisibleCount === products.length;
  const someVisibleSelected = selectedVisibleCount > 0 && selectedVisibleCount < products.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  useEffect(() => {
    const visibleIds = new Set(products.map((product) => product.id));
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => visibleIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [products]);

  useEffect(() => {
    if (bulkSelectionResetKey > 0) {
      setSelectedIds(new Set());
    }
  }, [bulkSelectionResetKey]);

  const selectedProducts = useMemo(
    () => products.filter((product) => selectedIds.has(product.id)),
    [products, selectedIds],
  );

  const toggleProductSelection = (productId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const toggleVisibleSelection = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) products.forEach((product) => next.delete(product.id));
      else products.forEach((product) => next.add(product.id));
      return next;
    });
  };

  const handleStatusToggle = async (product: Product, nextIsActive: boolean) => {
    setStatusUpdatingIds((current) => new Set(current).add(product.id));
    try {
      await onStatusToggle(product, nextIsActive);
    } finally {
      setStatusUpdatingIds((current) => {
        const next = new Set(current);
        next.delete(product.id);
        return next;
      });
    }
  };

  /** Producto mapeado para el PreviewSheet — se actualiza cuando cambia rawPreviewProduct */
  const previewProduct = useMemo(
    () => (rawPreviewProduct ? toPreviewProduct(rawPreviewProduct) : null),
    [rawPreviewProduct],
  );

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, product: Product) => {
    const menu = actionsMenuRef.current;
    if (menu) {
      setMenuProduct(product);
      menu.anchorElement = event.currentTarget;
      menu.open = true;
    }
  };

  const closeMenu = () => {
    const menu = actionsMenuRef.current;
    if (menu) menu.open = false;
  };

  const handleGoToProduct = () => {
    closeMenu();
    if (menuProduct) router.push(getBusinessPath(businessSlug, `/product/${menuProduct.id}`));
  };

  const handleShareProduct = () => {
    closeMenu();
    if (menuProduct) {
      const businessPath = getBusinessPath(businessSlug, `/product/${menuProduct.id}`);
      const url = window.location.origin + businessPath;
      navigator.clipboard
        .writeText(url)
        .then(() => setCopiedAlert(true))
        .catch(() => {
          console.error('Failed to copy to clipboard');
        });
    }
  };

  const handlePreviewEdit = () => {
    if (rawPreviewProduct) onEdit(rawPreviewProduct);
  };

  const handlePreviewDelete = () => {
    if (rawPreviewProduct) onDelete(rawPreviewProduct);
  };

  const handlePublicMetadataChange = (productId: string, publicKeys: string[]) => {
    setRawPreviewProduct((current) => {
      if (!current || current.id !== productId) return current;
      return {
        ...current,
        metadata: {
          ...(current.metadata ?? {}),
          _public: publicKeys,
        },
      };
    });
    router.refresh();
  };

  return (
    <>
      {selectedIds.size > 0 && (
        <div
          className="bulk-actions-bar"
          role="toolbar"
          aria-label="Acciones para productos seleccionados"
        >
          <div className="bulk-actions-count" aria-live="polite">
            <strong>{selectedIds.size}</strong>
            <span>{selectedIds.size === 1 ? 'seleccionado' : 'seleccionados'}</span>
          </div>
          <div className="bulk-actions-group">
            <button
              type="button"
              className="bulk-action-button"
              disabled={!canEditProducts}
              title={
                canEditProducts
                  ? 'Cambiar estado de los productos seleccionados'
                  : 'No tienes permiso para editar productos'
              }
              onClick={() => onBulkAction?.('status', selectedProducts)}
            >
              <Icon>toggle_on</Icon>
              Cambiar estado
            </button>
            <button
              type="button"
              className="bulk-action-button"
              disabled={!canEditProducts}
              title={
                canEditProducts
                  ? 'Cambiar categoría de los productos seleccionados'
                  : 'No tienes permiso para editar productos'
              }
              onClick={() => onBulkAction?.('category', selectedProducts)}
            >
              <Icon>category</Icon>
              Cambiar categoría
            </button>
            <button
              type="button"
              className="bulk-action-button"
              disabled={!canEditProducts}
              title={
                canEditProducts
                  ? 'Ajustar stock de los productos seleccionados'
                  : 'No tienes permiso para editar productos'
              }
              onClick={() => onBulkAction?.('stock', selectedProducts)}
            >
              <Icon>inventory_2</Icon>
              Ajustar stock
            </button>
          </div>
          <button
            type="button"
            className="bulk-deselect-button"
            onClick={() => setSelectedIds(new Set())}
          >
            Deseleccionar
          </button>
        </div>
      )}
      <div className="table-wrapper">
        <table className="storage-table">
          <thead>
            <tr>
              <th className="selection-column">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allVisibleSelected}
                  aria-label="Seleccionar todos los productos de esta página"
                  onChange={toggleVisibleSelection}
                />
              </th>
              <TableHeader
                label="Producto"
                sortKey="name"
                sortConfig={sortConfig}
                onSort={onSort}
              />
              <TableHeader
                label="Categoría"
                sortKey="category"
                sortConfig={sortConfig}
                onSort={onSort}
              />
              <TableHeader label="Stock" sortKey="stock" sortConfig={sortConfig} onSort={onSort} />
              <TableHeader label="Precio" sortKey="price" sortConfig={sortConfig} onSort={onSort} />
              <TableHeader
                label="Estado"
                sortKey="status"
                sortConfig={sortConfig}
                onSort={onSort}
              />
              {visibleExtraColumns.map((col) => (
                <th key={col} className="extra-col">
                  <span style={{ textTransform: 'capitalize' }}>{col}</span>
                  <span className="extra-col-chip">extra</span>
                </th>
              ))}
              <th style={{ textAlign: 'center' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td
                  colSpan={7 + visibleExtraColumns.length}
                  style={{ textAlign: 'center', padding: 0 }}
                >
                  <EmptyState />
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id} className={selectedIds.has(product.id) ? 'selected-row' : ''}>
                  <td className="selection-column">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(product.id)}
                      aria-label={`Seleccionar ${product.name}`}
                      onChange={() => toggleProductSelection(product.id)}
                    />
                  </td>
                  <td>
                    <div className="product-cell">
                      <div
                        className="product-info"
                        style={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}
                        onClick={() => {
                          setRawPreviewProduct(product);
                          setPreviewSignal((prev) => prev + 1);
                        }}
                      >
                        <div className="product-img-container">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              className="product-img"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.style.display = 'none';
                                const placeholder = target.nextElementSibling as HTMLElement;
                                if (placeholder) placeholder.style.display = 'flex';
                              }}
                            />
                          ) : null}
                          <div
                            className="product-img placeholder"
                            style={{
                              display: product.image ? 'none' : 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'var(--md-sys-color-surface-container-high)',
                              borderRadius: 8,
                              flexShrink: 0,
                              width: '100%',
                              height: '100%',
                            }}
                          >
                            <Icon style={{ fontSize: 22, opacity: 0.4 }}>image_not_supported</Icon>
                          </div>
                        </div>
                        <div className="product-copy">
                          <span className="product-name">{product.name}</span>
                          <ProductDetails product={product} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="secondary-text">{product.category}</td>
                  <td>
                    <div className="stock-cell">
                      <div className="stock-summary">
                        <span className="stock-value">{product.stock}</span>
                        {product.stock === 0 && (
                          <span className="stock-state stock-out">Agotado</span>
                        )}
                        {product.stock > 0 && product.stock <= 10 && (
                          <span className="stock-state stock-low">Stock bajo</span>
                        )}
                      </div>
                      {(isOwner || can('products.edit')) && (
                        <button
                          type="button"
                          className="restock-button"
                          onClick={() => onEdit(product, { focusStock: true })}
                        >
                          + Reponer
                        </button>
                      )}
                    </div>
                  </td>
                  <td>
                    <span
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: '1.8rem',
                        paddingLeft: '3.2rem',
                        gap: 8,
                      }}
                    >
                      {product.secondPrice && (
                        <span
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            backgroundColor: '#dc2626',
                            color: '#fff',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: 4,
                            lineHeight: '1.4',
                          }}
                        >
                          -
                          {Math.round(
                            ((parsePriceValue(product.price) -
                              parsePriceValue(product.secondPrice)) /
                              parsePriceValue(product.price)) *
                              100,
                          )}
                          %
                        </span>
                      )}
                      <strong style={{ fontSize: '0.95rem', fontWeight: 600 }}>
                        {formatPrice(
                          parsePriceValue(product.secondPrice ?? product.price),
                          currencySymbol,
                        )}
                      </strong>
                      {product.secondPrice && (
                        <span
                          className="secondary-text"
                          style={{ textDecoration: 'line-through', fontSize: '0.8rem' }}
                        >
                          {formatPrice(parsePriceValue(product.price), currencySymbol)}
                        </span>
                      )}
                    </span>
                  </td>
                  <td>
                    <div className="status-cell">
                      {isOwner || can('products.edit') ? (
                        <>
                          <button
                            type="button"
                            role="switch"
                            className={`status-switch ${product.status === 'ACTIVO' ? 'is-on' : ''}`}
                            aria-checked={product.status === 'ACTIVO'}
                            aria-label={`${product.status === 'ACTIVO' ? 'Desactivar' : 'Activar'} ${product.name}`}
                            aria-busy={statusUpdatingIds.has(product.id)}
                            disabled={statusUpdatingIds.has(product.id)}
                            onClick={() =>
                              void handleStatusToggle(product, product.status !== 'ACTIVO')
                            }
                          >
                            <span className="status-switch-thumb" />
                          </button>
                          <span className="status-label">
                            {product.status === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                          </span>
                        </>
                      ) : (
                        <span className="status-label">
                          {product.status === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                        </span>
                      )}
                    </div>
                  </td>
                  {visibleExtraColumns.map((col) => {
                    const metaEntry = product.metadata
                      ? Object.entries(product.metadata).find(([key]) => key === col)
                      : undefined;
                    const metaValue = metaEntry?.[1];
                    return (
                      <td key={col} className="extra-col-value">
                        {metaValue !== undefined && metaValue !== null ? String(metaValue) : '—'}
                      </td>
                    );
                  })}
                  <td>
                    <div className="actions-cell">
                      {(isOwner || can('products.edit')) && (
                        <IconButton aria-label="Editar" onClick={() => onEdit(product)}>
                          <Icon style={{ fontSize: '18px' }}>edit</Icon>
                        </IconButton>
                      )}
                      {(isOwner || can('products.delete')) && (
                        <IconButton aria-label="Eliminar" onClick={() => onDelete(product)}>
                          <Icon style={{ fontSize: '18px' }}>delete</Icon>
                        </IconButton>
                      )}
                      <IconButton
                        aria-label="Más opciones"
                        onClick={(e) => handleMenuClick(e, product)}
                      >
                        <Icon style={{ fontSize: '18px' }}>more_vert</Icon>
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ProductActionsMenu
        id="product-actions-menu"
        menuRef={actionsMenuRef}
        onView={handleGoToProduct}
        onShare={handleShareProduct}
      />

      <ProductPreviewSheet
        slug={businessSlug}
        product={previewProduct}
        openSignal={previewSignal}
        isOwner={isOwner}
        hasPaymentGateway={true}
        culqiPublicKey={undefined}
        visibleExtraColumns={visibleExtraColumns}
        onPublicMetadataChange={handlePublicMetadataChange}
        onEdit={handlePreviewEdit}
        onDelete={handlePreviewDelete}
      />

      <AlertSnackbar
        open={copiedAlert}
        description="Enlace copiado al portapapeles"
        color="primary"
        icon="content_copy"
        onClose={() => setCopiedAlert(false)}
      />
    </>
  );
};
