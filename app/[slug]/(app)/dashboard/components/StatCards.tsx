import { Clock, MessageSquare, Package, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import styles from './StatCards.module.css';

interface StatCardsProps {
  businessSlug: string;
  ordersToPrepareCount?: number;
  dueTodayCount?: number;
  unreadMessages: number;
  unreadChatsCount?: number;
  outOfStockCount: number;
  lowStockCount: number;
  monthlySalesAmount: string;
  dailySalesAmount: string;
  monthlyChangePct: number;
}

export function StatCards({
  businessSlug,
  ordersToPrepareCount = 0,
  dueTodayCount,
  unreadMessages,
  unreadChatsCount,
  outOfStockCount,
  lowStockCount,
  monthlySalesAmount,
  dailySalesAmount,
  monthlyChangePct,
}: StatCardsProps) {
  const isOrdersAlert = ordersToPrepareCount > 0;
  const replenishTotal = outOfStockCount + lowStockCount;
  const trendArrow = monthlyChangePct >= 0 ? '↑' : '↓';

  let ordersSubtitle = 'Sin pedidos pendientes';
  if (isOrdersAlert) {
    ordersSubtitle =
      dueTodayCount !== undefined && dueTodayCount > 0
        ? `${dueTodayCount} vencen hoy`
        : 'Listos para preparar';
  }

  const messagesSubtitle =
    unreadChatsCount !== undefined
      ? `en ${unreadChatsCount.toLocaleString('es-PE')} chats por responder`
      : 'mensajes sin leer';

  return (
    <section className={styles.grid} aria-label="Resumen del negocio">
      <article className={`${styles.card} ${isOrdersAlert ? styles.cardAlert : ''}`}>
        <div className={styles.iconTile}>
          <Clock size={22} aria-hidden="true" />
        </div>
        <div className={styles.body}>
          <div className={styles.label}>Pedidos por preparar</div>
          <div className={styles.value}>{ordersToPrepareCount.toLocaleString('es-PE')}</div>
          <div className={styles.subtitle}>{ordersSubtitle}</div>
          <a href="#pedidos" className={isOrdersAlert ? styles.alertLink : styles.link}>
            Preparar pedidos →
          </a>
        </div>
      </article>

      <article className={styles.card}>
        <div className={styles.iconTile}>
          <MessageSquare size={22} aria-hidden="true" />
        </div>
        <div className={styles.body}>
          <div className={styles.label}>Mensajes nuevos</div>
          <div className={styles.value}>{unreadMessages.toLocaleString('es-PE')}</div>
          <div className={styles.subtitle}>{messagesSubtitle}</div>
          <Link href={`/${businessSlug}/chat`} className={styles.link}>
            Abrir chats →
          </Link>
        </div>
      </article>

      <article className={styles.card}>
        <div className={styles.iconTile}>
          <Package size={22} aria-hidden="true" />
        </div>
        <div className={styles.body}>
          <div className={styles.label}>Por reponer</div>
          <div className={styles.value}>{replenishTotal.toLocaleString('es-PE')}</div>
          <div className={styles.subtitle}>
            {outOfStockCount} agotados · {lowStockCount} stock bajo
          </div>
          <Link
            href={`/${businessSlug}/storage?quickView=${outOfStockCount > 0 ? 'out-of-stock' : 'low-stock'}`}
            className={styles.link}
          >
            Ver lista de compra →
          </Link>
        </div>
      </article>

      <article className={styles.card}>
        <div className={styles.iconTile}>
          <TrendingUp size={22} aria-hidden="true" />
        </div>
        <div className={styles.body}>
          <div className={styles.label}>Ventas del mes</div>
          <div className={styles.value}>{monthlySalesAmount}</div>
          <div className={styles.subtitle}>
            Hoy {dailySalesAmount} · {trendArrow} {Math.abs(monthlyChangePct)}% vs. mes anterior
          </div>
          <a href="#ventas" className={styles.link}>
            Ver ventas →
          </a>
        </div>
      </article>
    </section>
  );
}
