'use client';

import type { BusinessEntitlements } from '@/core/entitlements/plans';
import { getBusinessPath } from '@/shared/utils/url';
import { Check, Copy, ExternalLink, Plus, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import styles from './DashboardHeader.module.css';
import { NotificationBell } from './NotificationBell';

const PLAN_LABELS: Record<string, string> = {
  lite: 'Lite',
  lite_pago: 'Lite Pago',
  lite_plus: 'Lite Plus',
};

interface DashboardHeaderProps {
  businessName: string;
  businessId: string;
  businessSlug?: string;
  logoUrl: string | null;
  entitlements: BusinessEntitlements;
  /** ISO date string — si hay vencimiento próximo */
  planEndDate?: string | null;
}

export function DashboardHeader({
  businessName,
  businessId: _businessId,
  businessSlug,
  logoUrl,
  entitlements,
  planEndDate,
}: DashboardHeaderProps) {
  const [copied, setCopied] = useState(false);

  const planLabel = PLAN_LABELS[entitlements.plan] ?? entitlements.plan;

  const daysUntilExpiry = planEndDate
    ? /* eslint-disable-next-line */
      Math.ceil((new Date(planEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const showExpiryWarning =
    daysUntilExpiry !== null && daysUntilExpiry <= 7 && daysUntilExpiry >= 0;

  let expiryMessage = '';
  if (showExpiryWarning) {
    expiryMessage =
      daysUntilExpiry === 0
        ? 'Tu plan vence hoy'
        : `Tu plan vence en ${daysUntilExpiry} día${daysUntilExpiry === 1 ? '' : 's'}`;
  }

  const initials = businessName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const storePath = businessSlug ? getBusinessPath(businessSlug) : null;
  const storagePath = businessSlug ? `${getBusinessPath(businessSlug)}/storage` : null;

  const handleCopyLink = async () => {
    if (!businessSlug || !storePath) return;
    const url =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}${storePath}`
        : `https://${businessSlug}.storelite.app`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.identity}>
        <div className={styles.logoWrap}>
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={businessName}
              className={styles.logo}
              width={56}
              height={56}
            />
          ) : (
            <div className={styles.logoFallback}>{initials}</div>
          )}
        </div>

        <div className={styles.info}>
          <h1 className={styles.businessName}>{businessName}</h1>
          <div className={styles.meta}>
            <span className={styles.planBadge}>
              <Star className={styles.planIcon} aria-hidden="true" />
              {planLabel}
            </span>
            {entitlements.isActive ? (
              <span className={styles.statusActive}>Activo</span>
            ) : (
              <span className={styles.statusInactive}>Inactivo</span>
            )}
            {businessSlug && (
              <>
                <span aria-hidden="true">·</span>
                <span className={styles.domainText}>{businessSlug}.storelite.app</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={styles.spacer} />

      <div className={styles.actions}>
        {showExpiryWarning && (
          <div className={styles.expiryWarning}>
            <span className={styles.expiryIcon} aria-hidden="true">
              ⚠️
            </span>
            <span className={styles.expiryText}>{expiryMessage}</span>
          </div>
        )}

        {storePath && (
          <Link href={storePath} className={styles.actionBtn}>
            <ExternalLink size={18} aria-hidden="true" />
            <span>Ver mi tienda</span>
          </Link>
        )}

        {businessSlug && (
          <button type="button" className={styles.actionBtn} onClick={handleCopyLink}>
            {copied ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Copy size={18} aria-hidden="true" />
            )}
            <span>{copied ? 'Copiado' : 'Copiar link'}</span>
          </button>
        )}

        {storagePath && (
          <Link href={storagePath} className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}>
            <Plus size={18} aria-hidden="true" />
            <span>Añadir producto</span>
          </Link>
        )}

        <div className={styles.bellWrap}>
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
