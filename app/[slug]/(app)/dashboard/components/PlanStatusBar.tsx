import type { BusinessEntitlements } from '@/core/entitlements/plans';
import { Star } from 'lucide-react';
import Link from 'next/link';
import styles from './PlanStatusBar.module.css';

const PLAN_LABELS: Record<string, string> = {
  lite: 'Lite',
  lite_pago: 'Lite Pago',
  lite_plus: 'Lite Plus',
};

interface PlanStatusBarProps {
  entitlements: BusinessEntitlements;
  currentProducts: number;
  currentCategories: number;
  planStartDate?: string | null;
  planEndDate?: string | null;
  lastUpdatedAt?: string | null;
}

function formatShortDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}

function getPlanTimingInfo(planStartDate?: string | null, planEndDate?: string | null) {
  const startFormatted = formatShortDate(planStartDate);
  const endFormatted = formatShortDate(planEndDate);

  let periodSubtitle = 'Plan activo';
  if (startFormatted && endFormatted) {
    periodSubtitle = `Vigente del ${startFormatted} al ${endFormatted}`;
  } else if (endFormatted) {
    periodSubtitle = `Vence el ${endFormatted}`;
  }

  if (!planEndDate) {
    return { periodSubtitle, remainingLabel: 'Sin vencimiento', remainingPct: 100 };
  }

  const endMs = new Date(planEndDate).getTime();
  const daysLeft = Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));
  const remainingLabel = `${daysLeft} día${daysLeft === 1 ? '' : 's'}`;
  const totalDays = planStartDate
    ? Math.max(
        1,
        Math.round(Math.max(1, endMs - new Date(planStartDate).getTime()) / (1000 * 60 * 60 * 24)),
      )
    : 30;
  const remainingPct = Math.min(100, Math.round((daysLeft / totalDays) * 100));

  return { periodSubtitle, remainingLabel, remainingPct };
}

export function PlanStatusBar({
  entitlements,
  currentProducts,
  currentCategories,
  planStartDate,
  planEndDate,
}: PlanStatusBarProps) {
  const maxProducts = entitlements.maxProducts;
  const maxCategories = entitlements.maxCategories;

  const productUsage = maxProducts > 0 ? Math.min((currentProducts / maxProducts) * 100, 100) : 0;
  const categoryUsage =
    maxCategories > 0 ? Math.min((currentCategories / maxCategories) * 100, 100) : 0;
  const isCategoriesOverLimit = maxCategories > 0 && currentCategories > maxCategories;
  const planLabel = PLAN_LABELS[entitlements.plan] ?? entitlements.plan;
  const { periodSubtitle, remainingLabel, remainingPct } = getPlanTimingInfo(
    planStartDate,
    planEndDate,
  );

  return (
    <section className={styles.card} aria-label="Mi plan">
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>Mi plan</h3>
          <small className={styles.subtitle}>{periodSubtitle}</small>
        </div>
        <span className={styles.planPill}>
          <Star size={12} aria-hidden="true" />
          {planLabel}
        </span>
      </div>

      <div className={styles.meterGroup}>
        <div className={styles.meterRow}>
          <span>Tiempo restante</span>
          <strong>{remainingLabel}</strong>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${remainingPct}%` }} />
        </div>
      </div>

      <div className={styles.meterGroup}>
        <div className={styles.meterRow}>
          <span>Productos</span>
          <strong>
            {currentProducts} de {maxProducts === -1 ? '∞' : maxProducts}
          </strong>
        </div>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${productUsage}%` }} />
        </div>
      </div>

      <div className={styles.meterGroup}>
        <div className={styles.meterRow}>
          <span>Categorías</span>
          <strong className={isCategoriesOverLimit ? styles.overLimitText : ''}>
            {currentCategories} de {maxCategories === -1 ? '∞' : maxCategories}
            {isCategoriesOverLimit ? ' · te pasaste' : ''}
          </strong>
        </div>
        <div className={`${styles.progressTrack} ${isCategoriesOverLimit ? styles.trackBad : ''}`}>
          <div className={styles.progressFill} style={{ width: `${categoryUsage}%` }} />
        </div>
      </div>

      <div className={styles.actions}>
        <Link href="/pricing" className={styles.primaryBtn}>
          {entitlements.plan === 'lite_plus' ? 'Renovar plan' : 'Mejorar plan'}
        </Link>
        <Link href="/pricing" className={styles.secondaryLink}>
          Ver límites
        </Link>
      </div>
    </section>
  );
}
