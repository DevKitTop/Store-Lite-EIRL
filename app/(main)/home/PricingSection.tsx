'use client';

import type { PublicLandingPromotion } from '@/features/promotions/publicPromotionResolver';
import { PLAN_PRICES, centimosToSoles, roundTwo } from '@/shared/billing/planPrices';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from './PricingSection.module.css';

type BillingPeriod = 'monthly' | 'annual';
type PlanKey = 'lite_pago' | 'lite_plus';

interface Plan {
  key: PlanKey;
  name: string;
  kicker: string;
  featured: boolean;
  badge?: string;
  description: string;
  features: readonly string[];
  cta: string;
  ctaVariant: 'primary' | 'secondary';
}

const PLANS: readonly Plan[] = [
  {
    key: 'lite_pago',
    name: PLAN_PRICES.lite_pago.label,
    kicker: 'Para empezar',
    featured: false,
    description:
      'Para negocios pequeños que quieren tener su catálogo online y empezar a recibir pedidos.',
    features: [
      'Tu propia tienda online con subdominio en Store Lite.',
      'Catálogo y presentación de productos.',
      'Gestión de pedidos.',
      'Experiencia de compra y pagos online.',
      'Personalización avanzada: edición del negocio.',
      'SEO avanzado: controla cómo te encuentra Google.',
      'Dashboard de ventas y métricas de progreso.',
      'Hasta 300 productos publicados.',
      'Equipo de trabajo con 2 usuarios adicionales.',
    ],
    cta: 'Elegir Lite Pago',
    ctaVariant: 'secondary',
  },
  {
    key: 'lite_plus',
    name: PLAN_PRICES.lite_plus.label,
    kicker: 'Para crecer a tu ritmo',
    featured: true,
    badge: 'Más capacidad',
    description:
      'Para negocios que manejan más productos y necesitan mayor capacidad de inventario.',
    features: [
      'Todo lo incluido en Lite Pago.',
      'Hasta 600 productos publicados.',
      'Hasta 3 imágenes por producto.',
      'Equipo de hasta 4 usuarios adicionales.',
      'Dashboard avanzado con métricas en tiempo real.',
    ],
    cta: 'Elegir Lite Plus',
    ctaVariant: 'primary',
  },
] as const;

function periodLabel(period: BillingPeriod): string {
  return period === 'annual' ? '/mes facturado anual' : '/mes';
}

function planPriceFor(planKey: PlanKey, period: BillingPeriod): string {
  const price = planKey === 'lite_pago' ? PLAN_PRICES.lite_pago : PLAN_PRICES.lite_plus;
  const cents = period === 'monthly' ? price.monthly : price.annual / 12;
  return `S/${roundTwo(centimosToSoles(cents))}`;
}

function discountedPriceFor(
  planKey: PlanKey,
  period: BillingPeriod,
  promotion: PublicLandingPromotion | null,
): string | null {
  if (!promotion || planKey !== 'lite_pago') return null;

  const cents =
    period === 'monthly'
      ? promotion.finalMonthlyPriceCents
      : promotion.finalAnnualMonthlyPriceCents;
  return `S/${roundTwo(centimosToSoles(cents))}`;
}

function originalPriceFor(
  planKey: PlanKey,
  period: BillingPeriod,
  promotion: PublicLandingPromotion | null,
): string | null {
  if (!promotion || planKey !== 'lite_pago') return null;

  const cents =
    period === 'monthly'
      ? promotion.originalMonthlyPriceCents
      : promotion.originalAnnualMonthlyPriceCents;
  return `S/${roundTwo(centimosToSoles(cents))}`;
}

interface PricingSectionProps {
  promotion?: PublicLandingPromotion | null;
}

export default function PricingSection({ promotion }: PricingSectionProps) {
  const [period, setPeriod] = useState<BillingPeriod>('monthly');
  const [fetchedPromotion, setFetchedPromotion] = useState<PublicLandingPromotion | null>(null);

  useEffect(() => {
    if (promotion !== undefined) return;

    let cancelled = false;
    const loadPromotion = async () => {
      try {
        const response = await fetch('/api/promotions/public-landing');
        if (!response.ok) return;
        const data: { promotion?: PublicLandingPromotion | null } = await response.json();
        if (!cancelled) setFetchedPromotion(data.promotion ?? null);
      } catch {
        if (!cancelled) setFetchedPromotion(null);
      }
    };

    void loadPromotion();
    return () => {
      cancelled = true;
    };
  }, [promotion]);

  const activePromotion = promotion !== undefined ? promotion : fetchedPromotion;

  return (
    <>
      <section className={styles.section} id="planes" aria-labelledby="planes-title">
        <div className={styles.container}>
          <div className={styles.head} data-motion>
            <span className={styles.eyebrow}>
              <span className={styles.dot} aria-hidden="true" /> Precios simples
            </span>
            <h2 className={styles.heading} id="planes-title">
              Elige el espacio que <span className={styles.gradientText}>tu negocio necesita.</span>
            </h2>
            <p className={styles.lead}>
              La misma experiencia simple de Store Lite. Elige según la cantidad de productos e
              inventario que manejas.
            </p>
            <div className={styles.pricingNotes}>
              <div className={styles.pricingNote}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m5 12 4 4L19 6" />
                </svg>
                Crear tu cuenta no tiene costo.
              </div>
              <div className={styles.pricingNote}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m5 12 4 4L19 6" />
                </svg>
                Primer mes gratis.
              </div>
            </div>
          </div>

          {activePromotion && (
            <p className={styles.promotionBanner} role="status">
              <strong>{activePromotion.name}</strong> — {activePromotion.percentOff}% OFF en Lite
              Pago
            </p>
          )}

          <div className={styles.toggleWrap}>
            <div className={styles.toggle} role="group" aria-label="Período de facturación">
              <button
                type="button"
                className={`${styles.toggleButton} ${
                  period === 'monthly' ? styles.toggleActive : styles.toggleInactive
                }`}
                onClick={() => setPeriod('monthly')}
                aria-pressed={period === 'monthly'}
              >
                Mensual
              </button>
              <button
                type="button"
                className={`${styles.toggleButton} ${
                  period === 'annual' ? styles.toggleActive : styles.toggleInactive
                }`}
                onClick={() => setPeriod('annual')}
                aria-pressed={period === 'annual'}
              >
                Anual
              </button>
            </div>
          </div>

          <div className={styles.plans}>
            {PLANS.map((plan) => {
              const discountedPrice = discountedPriceFor(plan.key, period, activePromotion);
              const originalPrice = originalPriceFor(plan.key, period, activePromotion);

              return (
                <article
                  className={`${styles.plan} ${plan.featured ? styles.featured : ''}`}
                  key={plan.key}
                  data-motion
                >
                  {plan.badge && <span className={styles.planBadge}>{plan.badge}</span>}
                  <span className={styles.planKicker}>{plan.kicker}</span>
                  <h3>{plan.name}</h3>
                  <p className={styles.planDescription}>{plan.description}</p>
                  <div className={styles.price}>
                    <strong>{discountedPrice ?? planPriceFor(plan.key, period)}</strong>
                    {originalPrice && <span className={styles.originalPrice}>{originalPrice}</span>}
                    <span>{periodLabel(period)}</span>
                  </div>
                  <div className={styles.rule} />
                  <ul className={styles.planList}>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="m5 12 4 4L19 6" />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    className={`${styles.btn} ${
                      plan.ctaVariant === 'primary' ? styles.btnPrimary : styles.btnSecondary
                    }`}
                    href="/auth"
                  >
                    {plan.cta} <span aria-hidden="true">↗</span>
                  </Link>
                </article>
              );
            })}
          </div>

          <div className={styles.annualInfo}>
            <strong>¿Prefieres pagar por año?</strong> Ahorra 2 meses con pago anual. El precio se
            muestra como equivalente mensual y se factura según la tarifa vigente.
          </div>
        </div>
      </section>
    </>
  );
}
