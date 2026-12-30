'use client';

import { useState } from 'react';
import styles from './EarningsStats.module.css';

interface EarningItem {
  label: string;
  amount: string;
  percentage: number;
  isPositive: boolean;
  color: 'blue' | 'green' | 'purple';
  ordersCount?: number;
  averageTicket?: string;
}

interface DayBar {
  day: string;
  intensity: number;
  amountLabel?: string;
  isToday?: boolean;
  isFuture?: boolean;
}

interface EarningsStatsProps {
  data: {
    daily: EarningItem;
    weekly: EarningItem;
    monthly: EarningItem;
  };
  bestDays?: DayBar[];
}

type PeriodKey = 'daily' | 'weekly' | 'monthly';

const PERIOD_META_MAP = new Map<
  PeriodKey,
  { buttonLabel: string; heading: string; prevLabel: string }
>([
  ['daily', { buttonLabel: 'Hoy', heading: 'Hoy', prevLabel: 'vs. ayer' }],
  ['weekly', { buttonLabel: 'Semana', heading: 'Esta semana', prevLabel: 'vs. semana pasada' }],
  ['monthly', { buttonLabel: 'Mes', heading: 'Este mes', prevLabel: 'vs. mes anterior' }],
]);

function getActiveItem(data: EarningsStatsProps['data'], period: PeriodKey): EarningItem {
  if (period === 'daily') return data.daily;
  if (period === 'monthly') return data.monthly;
  return data.weekly;
}

const DEFAULT_DAYS: DayBar[] = [
  { day: 'Lun', intensity: 0 },
  { day: 'Mar', intensity: 0 },
  { day: 'Mié', intensity: 0 },
  { day: 'Jue', intensity: 0 },
  { day: 'Vie', intensity: 0 },
  { day: 'Sáb', intensity: 0 },
  { day: 'Dom', intensity: 0 },
];

export function EarningsStats({ data, bestDays }: EarningsStatsProps) {
  const [period, setPeriod] = useState<PeriodKey>('weekly');

  const activeItem = getActiveItem(data, period);
  const meta = PERIOD_META_MAP.get(period) ?? {
    buttonLabel: 'Semana',
    heading: 'Esta semana',
    prevLabel: 'vs. semana pasada',
  };
  const trendArrow = activeItem.isPositive ? '↑' : '↓';
  const bars = bestDays && bestDays.length > 0 ? bestDays : DEFAULT_DAYS;

  return (
    <section id="ventas" className={styles.card} aria-label="Resumen de ventas">
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>Ventas</h3>
          <small className={styles.subtitle}>Pedidos pagados, sin contar los vencidos</small>
        </div>

        <div className={styles.segmented} role="tablist" aria-label="Período de ventas">
          {(['daily', 'weekly', 'monthly'] as PeriodKey[]).map((key) => {
            const label = PERIOD_META_MAP.get(key)?.buttonLabel ?? key;
            const isActive = period === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`${styles.segBtn} ${isActive ? styles.segBtnActive : ''}`}
                onClick={() => setPeriod(key)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.summaryRow}>
        <div>
          <div className={styles.periodLabel}>{meta.heading}</div>
          <div className={styles.amount}>{activeItem.amount}</div>
          <div className={styles.comparison}>
            {trendArrow} {Math.abs(activeItem.percentage)}% {meta.prevLabel}
          </div>
        </div>

        <div className={styles.metrics}>
          <div>
            <span className={styles.metricLabel}>Pedidos</span>
            <strong className={styles.metricVal}>
              {activeItem.ordersCount !== undefined ? activeItem.ordersCount : '—'}
            </strong>
          </div>
          <div>
            <span className={styles.metricLabel}>Ticket promedio</span>
            <strong className={styles.metricVal}>{activeItem.averageTicket ?? '—'}</strong>
          </div>
        </div>
      </div>

      <div className={styles.bars} aria-label="Actividad por día">
        {bars.map((bar) => {
          const barHeight = bar.isFuture ? 6 : Math.max(8, Math.round((bar.intensity / 100) * 120));
          return (
            <div
              key={bar.day}
              className={`${styles.bar} ${bar.isToday ? styles.barToday : ''} ${bar.isFuture ? styles.barFuture : ''}`}
            >
              <small className={styles.barAmount}>{bar.amountLabel ?? '\u00A0'}</small>
              <i className={styles.barFill} style={{ height: `${barHeight}px` }} />
              <span>{bar.day}</span>
            </div>
          );
        })}
      </div>

      <div className={styles.footerNote}>Hoy llevas {data.daily.amount}</div>
    </section>
  );
}
