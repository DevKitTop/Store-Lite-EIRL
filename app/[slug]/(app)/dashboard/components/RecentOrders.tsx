'use client';

import { ExportModal } from '@/features/storage/components/ExportModal';
import type { OrderItem } from '@/lib/types/orderStatus';
import { DB_STATUS_FILTERS, URBANO_STATUS_MAP } from '@/lib/types/orderStatus';
import { Select, SelectOption } from '@/shared/components/ui/inputs/Select';
import { getMaterialSelectValue, type MaterialSelectEvent } from '@/shared/utils';
import { getBusinessPath } from '@/shared/utils/url';
import { Clock, Download, Loader2, Package, Search, Store, Truck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import OrderModal from './OrderModal';
import styles from './RecentOrders.module.css';

export interface OrderPipelineCounts {
  toPay: number;
  toPrepare: number;
  toShipOrPickup: number;
  completed: number;
  inTransit?: number;
  readyForPickup?: number;
}

interface RecentOrdersProps {
  orders: OrderItem[];
  totalPages: number;
  currentPage: number;
  currentStatus: string;
  currentSearch: string;
  currentDate: string;
  currentDelivery?: string;
  currentSort?: string;
  businessSlug: string;
  businessName?: string;
  businessLogoUrl?: string | null;
  pipelineCounts?: OrderPipelineCounts;
}

const STATUS_MAP = new Map(Object.entries(URBANO_STATUS_MAP));

const PILL_CLASS_MAP = new Map<BadgeTone, string>([
  ['amb', styles.pill_amb],
  ['inf', styles.pill_inf],
  ['ok', styles.pill_ok],
  ['gry', styles.pill_gry],
]);

type BadgeTone = 'amb' | 'inf' | 'ok' | 'gry';

function getBadgeTone(status: string): BadgeTone {
  if (status === 'paid' || status === 'validando') return 'amb';
  if (status === 'en_reparto' || status === 'delivered') return 'inf';
  if (status === 'completed') return 'ok';
  return 'gry';
}

function getRowAction(order: OrderItem): { label: string; primary: boolean } {
  const isPickup = order.shippingType?.toLowerCase() === 'recojo';
  if (order.status === 'paid' || order.status === 'validando') {
    return { label: isPickup ? 'Marcar listo' : 'Preparar y enviar', primary: true };
  }
  if (order.status === 'delivered' && isPickup) {
    return { label: 'Marcar entregado', primary: true };
  }
  return { label: 'Ver detalle', primary: false };
}

function getCustomerName(order: OrderItem): string {
  const meta = order.metadata as Record<string, unknown> | null | undefined;
  const fromMeta =
    (typeof meta?.customerName === 'string' && meta.customerName) ||
    (typeof meta?.buyerName === 'string' && meta.buyerName) ||
    (typeof meta?.name === 'string' && meta.name);
  if (fromMeta) return fromMeta;
  if (order.buyerEmail) return order.buyerEmail.split('@')[0] || order.buyerEmail;
  return 'Cliente';
}

function getOrderQuantity(order: OrderItem): number {
  const meta = order.metadata as Record<string, unknown> | null | undefined;
  if (typeof meta?.quantity === 'number' && meta.quantity > 0) return meta.quantity;
  return 1;
}

function formatDeadlineHint(order: OrderItem): { text: string; urgent: boolean } {
  if (order.status === 'completed') {
    return { text: 'Pedido finalizado', urgent: false };
  }
  if (order.status === 'failed' || order.status === 'refunded') {
    return { text: 'Cerrado sin entrega', urgent: false };
  }
  if (order.finalizationDeadline) {
    const deadline = new Date(order.finalizationDeadline);
    if (!Number.isNaN(deadline.getTime())) {
      const formatted = deadline.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: 'short',
      });
      return { text: `Plazo: ${formatted}`, urgent: order.status === 'paid' };
    }
  }
  if (order.trackingNumber) {
    return { text: `Guía ${order.trackingNumber}`, urgent: false };
  }
  return { text: 'Sin plazo próximo', urgent: false };
}

export function RecentOrders({
  orders,
  totalPages,
  currentPage,
  currentStatus,
  currentSearch,
  currentDate,
  currentDelivery = 'all',
  currentSort = 'urgent',
  businessSlug,
  businessName,
  businessLogoUrl,
  pipelineCounts,
}: RecentOrdersProps) {
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [isFilterLoading, setIsFilterLoading] = useState(false);
  const [localSearch, setLocalSearch] = useState(currentSearch);

  useEffect(() => {
    setLocalSearch(currentSearch);
  }, [currentSearch]);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    document.body.style.overflow = selectedOrder ? 'hidden' : 'auto';
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [selectedOrder]);

  const updateFilters = (updates: Record<string, string | null>) => {
    setIsFilterLoading(true);
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === 'all' || value === '') {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    if (!('page' in updates)) {
      params.set('page', '1');
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
    setTimeout(() => {
      setIsFilterLoading(false);
    }, 500);
  };

  const handlePageChange = (newPage: number) => {
    setIsFilterLoading(true);
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', newPage.toString());
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
    setTimeout(() => {
      setIsFilterLoading(false);
    }, 500);
  };

  const handleOrderUpdate = (updatedOrder: OrderItem) => {
    setSelectedOrder(updatedOrder);
    router.refresh();
  };

  const counts: OrderPipelineCounts = pipelineCounts ?? {
    toPay: orders.filter((o) => o.status === 'pending').length,
    toPrepare: orders.filter((o) => o.status === 'paid' || o.status === 'validando').length,
    toShipOrPickup: orders.filter((o) => o.status === 'en_reparto' || o.status === 'delivered')
      .length,
    completed: orders.filter((o) => o.status === 'completed').length,
  };

  const shipSubtitle =
    counts.inTransit !== undefined && counts.readyForPickup !== undefined
      ? `${counts.inTransit} en camino · ${counts.readyForPickup} para recojo`
      : 'Envíos y recojos activos';

  return (
    <section id="pedidos" className={styles.card} aria-label="Pedidos recientes">
      <div className={styles.cardHeader}>
        <div>
          <h2 className={styles.cardTitle}>Pedidos</h2>
          <p className={styles.cardSubtitle}>
            El cliente paga, tú preparas, envías o entregas, y el pedido se finaliza
          </p>
        </div>
        <button
          type="button"
          className={styles.headerLink}
          onClick={() =>
            updateFilters({ search: null, status: null, date: null, delivery: null, sort: null })
          }
        >
          Ver todos →
        </button>
      </div>

      <div className={styles.pipeline}>
        <button
          type="button"
          className={styles.step}
          onClick={() => updateFilters({ status: currentStatus === 'pending' ? null : 'pending' })}
        >
          <span className={styles.stepNum}>1</span>
          <div className={styles.stepText}>
            <strong>Por pagar</strong>
            <small>El cliente aún no paga</small>
          </div>
          <span className={styles.stepCount}>{counts.toPay}</span>
        </button>

        <button
          type="button"
          className={`${styles.step} ${counts.toPrepare > 0 ? styles.stepHot : ''}`}
          onClick={() => updateFilters({ status: currentStatus === 'paid' ? null : 'paid' })}
        >
          <span className={styles.stepNum}>2</span>
          <div className={styles.stepText}>
            <strong>Por preparar</strong>
            <small>Ya pagó: te toca a ti</small>
          </div>
          <span className={styles.stepCount}>{counts.toPrepare}</span>
        </button>

        <button
          type="button"
          className={styles.step}
          onClick={() =>
            updateFilters({ status: currentStatus === 'en_reparto' ? null : 'en_reparto' })
          }
        >
          <span className={styles.stepNum}>3</span>
          <div className={styles.stepText}>
            <strong>Enviar o entregar</strong>
            <small>{shipSubtitle}</small>
          </div>
          <span className={styles.stepCount}>{counts.toShipOrPickup}</span>
        </button>

        <button
          type="button"
          className={styles.step}
          onClick={() =>
            updateFilters({ status: currentStatus === 'completed' ? null : 'completed' })
          }
        >
          <span className={styles.stepNum}>4</span>
          <div className={styles.stepText}>
            <strong>Finalizados</strong>
            <small>Pedidos completados</small>
          </div>
          <span className={styles.stepCount}>{counts.completed}</span>
        </button>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={18} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="N.º de pedido o cliente..."
            aria-label="Buscar por número de pedido o cliente"
            value={localSearch}
            onChange={(e) => {
              const value = e.target.value;
              setLocalSearch(value);
              if (value === '') {
                updateFilters({ search: null });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') updateFilters({ search: localSearch });
            }}
          />
        </div>

        <div className={styles.filterGroup}>
          <Select
            label="Estado"
            outlined
            value={currentStatus || 'all'}
            className={styles.filterSelect}
            onChange={(e: MaterialSelectEvent) =>
              updateFilters({ status: getMaterialSelectValue(e) })
            }
          >
            <SelectOption value="all">Todos</SelectOption>
            {DB_STATUS_FILTERS.map((key) => {
              const info = STATUS_MAP.get(key);
              if (!info) return null;
              return (
                <SelectOption key={key} value={key}>
                  {info.label}
                </SelectOption>
              );
            })}
          </Select>

          <Select
            label="Fecha"
            outlined
            value={currentDate || 'all'}
            className={styles.filterSelect}
            onChange={(e: MaterialSelectEvent) =>
              updateFilters({ date: getMaterialSelectValue(e) })
            }
          >
            <SelectOption value="all">Todo</SelectOption>
            <SelectOption value="today">Hoy</SelectOption>
            <SelectOption value="yesterday">Ayer</SelectOption>
            <SelectOption value="week">7 días</SelectOption>
            <SelectOption value="month">30 días</SelectOption>
          </Select>

          <Select
            label="Entrega"
            outlined
            value={currentDelivery || 'all'}
            className={styles.filterSelect}
            onChange={(e: MaterialSelectEvent) =>
              updateFilters({ delivery: getMaterialSelectValue(e) })
            }
          >
            <SelectOption value="all">Todos</SelectOption>
            <SelectOption value="envio">Envío</SelectOption>
            <SelectOption value="recojo">Recojo</SelectOption>
          </Select>

          <Select
            label="Orden"
            outlined
            value={currentSort || 'urgent'}
            className={styles.filterSelect}
            onChange={(e: MaterialSelectEvent) =>
              updateFilters({ sort: getMaterialSelectValue(e) })
            }
          >
            <SelectOption value="urgent">Urgentes</SelectOption>
            <SelectOption value="recent">Recientes</SelectOption>
          </Select>

          <button
            type="button"
            className={styles.exportBtn}
            onClick={() => setExportOpen(true)}
            title="Exportar reporte de ventas"
          >
            <Download size={18} aria-hidden="true" />
            <span>Exportar</span>
          </button>
        </div>
      </div>

      <div className={styles.tableContainer}>
        {isFilterLoading && (
          <div className={styles.loaderOverlay}>
            <Loader2 size={32} className={styles.loaderSpin} />
          </div>
        )}

        <div className={`${styles.orderGrid} ${styles.gridHeader}`} role="row">
          <span>Pedido</span>
          <span>Cliente y entrega</span>
          <span>Producto</span>
          <span>Total y pago</span>
          <span>Estado y plazo</span>
          <span>Acción</span>
        </div>

        {orders.length === 0 && !isFilterLoading ? (
          <div className={styles.emptyState}>No se encontraron pedidos con estos filtros.</div>
        ) : (
          orders.map((order) => {
            const statusInfo = STATUS_MAP.get(order.status) || {
              label: order.status,
              className: '',
              progress: 0,
            };
            const badgeTone = getBadgeTone(order.status);
            const pillToneClass = PILL_CLASS_MAP.get(badgeTone) ?? styles.pill_gry;
            const action = getRowAction(order);
            const isPickup = order.shippingType?.toLowerCase() === 'recojo';
            const deptSuffix = order.shippingDepartment ? ` · ${order.shippingDepartment}` : '';
            const deliveryLabel = isPickup ? 'Recojo en tienda' : `Envío${deptSuffix}`;
            const qty = getOrderQuantity(order);
            const deadlineHint = formatDeadlineHint(order);

            return (
              <div key={order.id} className={`${styles.orderGrid} ${styles.gridRow}`} role="row">
                <div>
                  <span className={styles.orderNumber}>
                    #{order.orderNumber || order.id.slice(0, 8).toUpperCase()}
                  </span>
                  <small className={styles.subText}>
                    {new Date(order.createdAt).toLocaleDateString('es-PE', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </small>
                </div>

                <div>
                  <strong className={styles.cellTitle}>{getCustomerName(order)}</strong>
                  <small className={`${styles.subText} ${styles.deliveryLine}`}>
                    {isPickup ? (
                      <Store size={14} aria-hidden="true" />
                    ) : (
                      <Truck size={14} aria-hidden="true" />
                    )}
                    <span>{deliveryLabel}</span>
                  </small>
                </div>

                <div className={styles.productCell}>
                  <div className={styles.thumb}>
                    {order.productImage ? (
                      <Image
                        src={order.productImage}
                        alt={order.productTitle}
                        width={46}
                        height={46}
                        className={styles.thumbImg}
                      />
                    ) : (
                      <Package size={20} aria-hidden="true" />
                    )}
                  </div>
                  <div className={styles.productInfo}>
                    <Link
                      href={getBusinessPath(businessSlug, `/product/${order.productId}`)}
                      target="_blank"
                      className={styles.productLink}
                    >
                      {order.productTitle}
                    </Link>
                    <small className={styles.subText}>
                      {qty} {qty === 1 ? 'unidad' : 'unidades'}
                    </small>
                  </div>
                </div>

                <div>
                  <strong className={styles.cellTitle}>
                    {new Intl.NumberFormat('es-PE', {
                      style: 'currency',
                      currency: order.currency,
                    }).format(Number(order.amount))}
                  </strong>
                  <small className={styles.subText}>{order.paymentMethod || '—'}</small>
                </div>

                <div>
                  <span className={`${styles.pill} ${pillToneClass}`}>{statusInfo.label}</span>
                  <small
                    className={`${styles.subText} ${deadlineHint.urgent ? styles.urgent : ''}`}
                  >
                    {deadlineHint.urgent && (
                      <Clock size={12} className={styles.inlineClock} aria-hidden="true" />
                    )}
                    {deadlineHint.text}
                  </small>
                </div>

                <div>
                  <button
                    type="button"
                    className={`${styles.rowBtn} ${action.primary ? styles.rowBtnPrimary : ''}`}
                    onClick={() => setSelectedOrder(order)}
                  >
                    {action.label}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className={styles.footer}>
        <span>Mostrando {orders.length} pedidos</span>
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => handlePageChange(currentPage - 1)}
              className={styles.pageBtn}
            >
              Anterior
            </button>
            <span className={styles.pageInfo}>
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => handlePageChange(currentPage + 1)}
              className={styles.pageBtn}
            >
              Siguiente
            </button>
          </div>
        )}
        <button
          type="button"
          className={styles.footerLink}
          onClick={() =>
            updateFilters({ search: null, status: null, date: null, delivery: null, sort: null })
          }
        >
          Ver todos los pedidos →
        </button>
      </div>

      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          businessSlug={businessSlug}
          onClose={() => setSelectedOrder(null)}
          onOrderUpdate={handleOrderUpdate}
        />
      )}

      <ExportModal
        open={exportOpen}
        slug={businessSlug}
        businessName={businessName}
        businessLogoUrl={businessLogoUrl}
        defaultMode="seller-pdf"
        allowedModes={['seller-pdf']}
        onClose={() => setExportOpen(false)}
      />
    </section>
  );
}
