'use client';

import { Heart } from 'lucide-react';
import { useState } from 'react';
import styles from './MarketInsights.module.css';

interface InsightItem {
  name: string;
  count: number;
  progress: number;
  revenueAmount?: number;
  revenueLabel?: string;
}

interface LikedProduct {
  id: string;
  title: string;
  stars: number;
}

interface TrendDay {
  day: string;
  intensity: number;
}

interface MarketInsightsProps {
  topProducts: InsightItem[];
  topCategories: InsightItem[];
  topLiked?: LikedProduct[];
  bestDays?: TrendDay[];
}

export function MarketInsights({ topProducts, topCategories, topLiked = [] }: MarketInsightsProps) {
  const [mode, setMode] = useState<'units' | 'revenue'>('units');

  const firstLiked = topLiked[0]?.title;
  const secondLiked = topLiked[1]?.title;

  const sortedProducts =
    mode === 'revenue'
      ? [...topProducts].sort((a, b) => (b.revenueAmount ?? 0) - (a.revenueAmount ?? 0))
      : topProducts;

  const maxRevenue = Math.max(...sortedProducts.map((p) => p.revenueAmount ?? 0), 1);

  return (
    <section className={styles.card} aria-label="Lo que más vendes">
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>Lo que más vendes</h3>
          <small className={styles.subtitle}>Últimos 30 días</small>
        </div>

        <div className={styles.segmented} role="tablist" aria-label="Ordenar ranking por">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'units'}
            className={`${styles.segBtn} ${mode === 'units' ? styles.segBtnActive : ''}`}
            onClick={() => setMode('units')}
          >
            Unidades
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'revenue'}
            className={`${styles.segBtn} ${mode === 'revenue' ? styles.segBtnActive : ''}`}
            onClick={() => setMode('revenue')}
          >
            Ingresos
          </button>
        </div>
      </div>

      {topProducts.length === 0 ? (
        <div className={styles.empty}>Aún no hay ventas registradas en los últimos 30 días.</div>
      ) : (
        <div className={styles.rankList}>
          {sortedProducts.map((p, index) => {
            const barWidth =
              mode === 'revenue' && p.revenueAmount !== undefined
                ? Math.round((p.revenueAmount / maxRevenue) * 100)
                : p.progress;
            return (
              <div key={p.name} className={styles.rankRow}>
                <strong className={styles.rankNum}>#{index + 1}</strong>
                <div className={styles.rankMain}>
                  <strong className={styles.productName}>{p.name}</strong>
                  <div className={styles.progressTrack}>
                    <div className={styles.progressFill} style={{ width: `${barWidth}%` }} />
                  </div>
                </div>
                <div className={styles.rankStats}>
                  <strong>
                    {p.count} {p.count === 1 ? 'venta' : 'ventas'}
                  </strong>
                  <small>{p.revenueLabel ?? '—'}</small>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {topCategories.length > 0 && (
        <div className={styles.categoryRow}>
          <span className={styles.categoryLabel}>Categorías</span>
          {topCategories.map((c) => (
            <span key={c.name} className={styles.chip}>
              <span>{c.name}</span>
              <strong>{c.count}</strong>
            </span>
          ))}
        </div>
      )}

      {firstLiked && (
        <div className={styles.tip}>
          <Heart size={18} className={styles.tipIcon} aria-hidden="true" />
          <span>
            A <strong>{firstLiked}</strong>
            {secondLiked ? (
              <>
                {' '}
                y <strong>{secondLiked}</strong>
              </>
            ) : null}{' '}
            les dieron like. Prueba con mejores fotos o una oferta.
          </span>
        </div>
      )}
    </section>
  );
}
