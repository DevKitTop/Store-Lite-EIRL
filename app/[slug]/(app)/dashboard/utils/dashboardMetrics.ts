import type { OrderPipelineCounts } from '../components/RecentOrders';

export interface PipelineCountRow {
  status: string;
  shippingType: string | null;
  count: number;
}

export interface DeadlineOrderRow {
  status: string;
  finalizationDeadline: Date | string | null;
}

const PREPARE_STATUSES = new Set(['paid', 'validando']);
const SHIP_OR_PICKUP_STATUSES = new Set(['en_reparto', 'delivered']);

export function buildOrderPipelineCounts(rows: PipelineCountRow[]): OrderPipelineCounts {
  let toPay = 0;
  let toPrepare = 0;
  let toShipOrPickup = 0;
  let completed = 0;
  let inTransit = 0;
  let readyForPickup = 0;

  for (const row of rows) {
    const qty = Number(row.count) || 0;
    if (row.status === 'pending') {
      toPay += qty;
    } else if (PREPARE_STATUSES.has(row.status)) {
      toPrepare += qty;
    } else if (SHIP_OR_PICKUP_STATUSES.has(row.status)) {
      toShipOrPickup += qty;
      if (row.shippingType?.toLowerCase() === 'recojo') {
        readyForPickup += qty;
      } else {
        inTransit += qty;
      }
    } else if (row.status === 'completed') {
      completed += qty;
    }
  }

  return {
    toPay,
    toPrepare,
    toShipOrPickup,
    completed,
    inTransit,
    readyForPickup,
  };
}

export function countOrdersDueToday(orders: DeadlineOrderRow[], now: Date = new Date()): number {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  let dueCount = 0;
  for (const order of orders) {
    if (!PREPARE_STATUSES.has(order.status) || !order.finalizationDeadline) continue;
    const deadline =
      order.finalizationDeadline instanceof Date
        ? order.finalizationDeadline
        : new Date(order.finalizationDeadline);
    if (Number.isNaN(deadline.getTime())) continue;
    if (deadline >= startOfToday && deadline < startOfTomorrow) {
      dueCount += 1;
    }
  }

  return dueCount;
}

export function buildOrderDateBounds(
  dateFilter: string,
  now: Date = new Date(),
): { from: Date; to?: Date } | null {
  if (!dateFilter || dateFilter === 'all') return null;

  if (dateFilter === 'today') {
    return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate()) };
  }
  if (dateFilter === 'yesterday') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    return { from: startOfYesterday, to: startOfToday };
  }
  if (dateFilter === 'week') {
    const from = new Date(now);
    from.setDate(from.getDate() - 7);
    return { from };
  }
  if (dateFilter === 'month') {
    const from = new Date(now);
    from.setDate(from.getDate() - 30);
    return { from };
  }

  return null;
}

export interface DayRevenueRow {
  day: number | string;
  revenue: string | number | null;
}

export interface DayBarItem {
  day: string;
  intensity: number;
  amountLabel?: string;
  isToday: boolean;
  isFuture: boolean;
}

const WEEK_DAY_ORDER = [
  { dow: 1, label: 'Lun' },
  { dow: 2, label: 'Mar' },
  { dow: 3, label: 'Mié' },
  { dow: 4, label: 'Jue' },
  { dow: 5, label: 'Vie' },
  { dow: 6, label: 'Sáb' },
  { dow: 0, label: 'Dom' },
] as const;

export function formatPenAmount(amount: number): string {
  return `S/ ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatAverageTicket(totalAmount: number, ordersCount: number): string {
  if (ordersCount <= 0 || totalAmount <= 0) return '—';
  return formatPenAmount(totalAmount / ordersCount);
}

export function buildWeeklyDayBars(rows: DayRevenueRow[], now: Date = new Date()): DayBarItem[] {
  const revenueByDow = new Map<number, number>();
  for (const row of rows) {
    const dow = Number(row.day);
    const val = parseFloat(String(row.revenue ?? '0')) || 0;
    revenueByDow.set(dow, val);
  }

  const maxRevenue = Math.max(...Array.from(revenueByDow.values()), 1);
  const todayDow = now.getDay();
  const todayIndex = WEEK_DAY_ORDER.findIndex((d) => d.dow === todayDow);

  return WEEK_DAY_ORDER.map((entry, idx) => {
    const revenue = revenueByDow.get(entry.dow) ?? 0;
    const isToday = entry.dow === todayDow;
    const isFuture = todayIndex >= 0 && idx > todayIndex;
    return {
      day: entry.label,
      intensity: revenue > 0 ? Math.round((revenue / maxRevenue) * 100) : 0,
      amountLabel: revenue > 0 ? formatPenAmount(revenue) : undefined,
      isToday,
      isFuture,
    };
  });
}
