import { describe, expect, it } from 'vitest';

import {
  buildOrderDateBounds,
  buildOrderPipelineCounts,
  buildWeeklyDayBars,
  countOrdersDueToday,
  formatAverageTicket,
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

  it('builds date bounds for today, yesterday, week, and month (30 days)', () => {
    const now = new Date('2026-12-18T14:00:00.000Z');
    const monthBounds = buildOrderDateBounds('month', now);
    expect(monthBounds?.from).toBeInstanceOf(Date);
    expect(monthBounds?.to).toBeUndefined();
    const diffDays = Math.round(
      (now.getTime() - (monthBounds?.from?.getTime() ?? 0)) / (1000 * 60 * 60 * 24),
    );
    expect(diffDays).toBe(30);
    expect(buildOrderDateBounds('all', now)).toBeNull();
  });

  it('builds 7-day sales bars with today highlight, future flags, and average ticket', () => {
    // 2026-12-16 is a Wednesday (DOW = 3)
    const wed = new Date('2026-12-16T15:00:00.000Z');
    const rows = [
      { day: 1, revenue: '462.68' }, // Lun
      { day: 2, revenue: '1744.33' }, // Mar
      { day: 3, revenue: '462.68' }, // Mié (today)
    ];

    const bars = buildWeeklyDayBars(rows, wed);
    expect(bars).toHaveLength(7);
    expect(bars[0]).toMatchObject({
      day: 'Lun',
      amountLabel: 'S/ 462.68',
      isToday: false,
      isFuture: false,
    });
    expect(bars[1]).toMatchObject({ day: 'Mar', intensity: 100, amountLabel: 'S/ 1,744.33' });
    expect(bars[2]).toMatchObject({ day: 'Mié', isToday: true, isFuture: false });
    expect(bars[3]).toMatchObject({ day: 'Jue', isToday: false, isFuture: true });
    expect(formatAverageTicket(2669.69, 5)).toBe('S/ 533.94');
    expect(formatAverageTicket(0, 0)).toBe('—');
  });
});
