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
