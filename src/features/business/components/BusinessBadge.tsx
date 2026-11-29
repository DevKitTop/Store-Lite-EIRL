'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import { Icon } from '@/shared/components/ui/data-display';
import styles from './BusinessBadge.module.css';

interface BusinessBadgeProps {
  kybVerified: boolean;
  trustLevel: BusinessTrustScore['trustLevel'];
  verifiedComplaints30d: number;
  incompleteRate30d: number;
}

interface TrustLevelConfig {
  icon: string;
  ariaLabel: string;
  tooltip: string;
  baseClass: string;
  testId: string;
}

const TRUST_LEVEL_CONFIG: Record<BusinessTrustScore['trustLevel'], TrustLevelConfig> = {
  verified: {
    icon: 'verified',
    ariaLabel: 'Negocio verificado por Store Lite',
    tooltip: 'Negocio verificado por Store Lite',
    baseClass: styles.badgeVerified,
    testId: 'business-badge-verified',
  },
  confiable: {
    icon: 'thumb_up',
    ariaLabel: 'Negocio confiable',
    tooltip: 'Identidad confirmada y sin alertas recientes',
    baseClass: styles.badgeConfiable,
    testId: 'business-badge-confiable',
  },
  new: {
    icon: 'fiber_new',
    ariaLabel: 'Negocio nuevo',
    tooltip: 'Negocio nuevo: menos de 30 días desde su creación',
    baseClass: styles.badgeNew,
    testId: 'business-badge-new',
  },
  unverified: {
    icon: 'help_outline',
    ariaLabel: 'Negocio sin verificar',
    tooltip: 'Negocio sin verificar: identidad o documentos aún no confirmados',
    baseClass: styles.badgeUnverified,
    testId: 'business-badge-unverified',
  },
  warning: {
    icon: 'warning',
    ariaLabel: 'Negocio con advertencia',
    tooltip: 'Negocio con alertas recientes',
    baseClass: styles.badgeWarning,
    testId: 'business-badge-warning',
  },
  deactivated: {
    icon: 'block',
    ariaLabel: 'Cuenta desactivada',
    tooltip: 'Cuenta desactivada',
    baseClass: styles.badgeDeactivated,
    testId: 'business-badge-deactivated',
  },
};

export default function BusinessBadge({
  kybVerified,
  trustLevel,
  verifiedComplaints30d,
}: BusinessBadgeProps) {
  const config = TRUST_LEVEL_CONFIG[trustLevel];
  const isFullyVerified = kybVerified && trustLevel === 'verified';

  const complaintNoun =
    verifiedComplaints30d === 1 ? 'denuncia verificada' : 'denuncias verificadas';
  const complaintSuffix =
    verifiedComplaints30d >= 2
      ? `: ${verifiedComplaints30d} ${complaintNoun} en los últimos 30 días`
      : '';
  const tooltipText = `${config.tooltip}${complaintSuffix}`;

  return (
    <span
      role="img"
      aria-label={config.ariaLabel}
      className={`${styles.badge} ${config.baseClass} ${isFullyVerified ? styles.badgeVerifiedFull : ''}`}
      data-testid={config.testId}
      title={tooltipText}
    >
      <Icon size={16}>{config.icon}</Icon>
    </span>
  );
}
