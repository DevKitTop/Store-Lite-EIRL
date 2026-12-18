import { describe, expect, it } from 'vitest';

import {
  buildOrderPipelineCounts,
  countOrdersDueToday,
} from '@/app/[slug]/(app)/dashboard/utils/dashboardMetrics';

describe('dashboard KPI and pipeline metrics (T7)', () => {
  it('aggregates pipeline counts and transit vs pickup breakdown', () => {
    const rows = [
      { status: 'pending', shippingType: 'envio', count: 2 },
      { status: 'paid', shippingType: 'recojo', count: 3 },
      { status: 'validando', shippingType: 'envio', count: 1 },
      { status: 'en_reparto', shippingType: 'envio', count: 4 },
      { status: 'delivered', shippingType: 'recojo', count: 2 },
      { status: 'delivered', shippingType: 'envio', count: 1 },
      { status: 'completed', shippingType: 'envio', count: 13 },
    ];

    expect(buildOrderPipelineCounts(rows)).toEqual({
      toPay: 2,
      toPrepare: 4,
      toShipOrPickup: 7,
      completed: 13,
      inTransit: 5,
      readyForPickup: 2,
    });
  });

  it('counts orders to prepare whose deadline falls today', () => {
    const now = new Date('2026-12-18T14:00:00.000Z');
    const orders = [
      { status: 'paid', finalizationDeadline: new Date('2026-12-18T22:00:00.000Z') },
      { status: 'validando', finalizationDeadline: new Date('2026-12-18T18:00:00.000Z') },
      { status: 'paid', finalizationDeadline: new Date('2026-12-19T10:00:00.000Z') },
      { status: 'completed', finalizationDeadline: new Date('2026-12-18T16:00:00.000Z') },
      { status: 'paid', finalizationDeadline: null },
    ];

    expect(countOrdersDueToday(orders, now)).toBe(2);
  });
});
