'use client';

import {
  hasStorefrontCustomizationAccess,
  hasStorefrontEditPermission,
} from '@/core/storefront/storefrontCustomizationAccess';
import {
  STOREFRONT_TEMPLATE_EMPHASIS_LABELS,
  getStorefrontTemplateIdFromPreferences,
  getStorefrontTemplateRecommendations,
  type StorefrontTemplateId,
  type StorefrontTemplateRecommendation,
} from '@/core/storefront/storefrontTemplateCatalog';
import type { Permission } from '@/lib/permissions/definitions';
import { Button, Card, Icon } from '@/shared/components/ui';
import { getBusinessPath } from '@/shared/utils/url';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import type { Entitlements, SettingsBusiness } from '../constants';
import settingsStyles from '../settings.module.css';
import styles from './TemplatesSection.module.css';

interface TemplatesSectionProps {
  business: SettingsBusiness;
  entitlements: Entitlements;
  isOwner: boolean;
  permissions: Permission[];
}

export function TemplatesSection({
  business,
  entitlements,
  isOwner,
  permissions,
}: TemplatesSectionProps) {
  const router = useRouter();
  const [pendingTemplateId, setPendingTemplateId] = useState<StorefrontTemplateId | null>(null);

  const canCustomizeStorefront = hasStorefrontCustomizationAccess({
    hasEditPermission: hasStorefrontEditPermission({ isOwner, permissions }),
    canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
  });

  if (!canCustomizeStorefront) {
    return (
      <div className={settingsStyles.sectionArea}>
        <div className={settingsStyles.businessHero}>
          <div className={settingsStyles.businessHeroIcon}>
            <Icon size={28}>dashboard_customize</Icon>
          </div>
          <div>
            <h2 className={settingsStyles.businessHeroTitle}>Templates</h2>
            <p className={settingsStyles.businessHeroSubtitle}>
              Elegí una plantilla para tu tienda.
            </p>
          </div>
        </div>
        <Card variant="outlined" className={settingsStyles.upgradeBanner}>
          <div className={settingsStyles.upgradeBannerContent}>
            <Icon size={24} style={{ color: 'var(--md-sys-color-primary)' } as CSSProperties}>
              lock
            </Icon>
            <div>
              <p className={settingsStyles.upgradeBannerTitle}>
                Templates disponibles en planes pagos
              </p>
              <p className={settingsStyles.upgradeBannerText}>
                Esta configuración está disponible en planes con personalización del storefront.
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const recommendations = getStorefrontTemplateRecommendations(business.storeType);
  const topRecommendation = recommendations[0];
  const appliedTemplateId = getStorefrontTemplateIdFromPreferences(business.preferences);

  const handleSelect = (templateId: StorefrontTemplateId) => {
    // The applied theme is already in use: guard here too because MD3 custom
    // buttons do not enforce the native `disabled` semantics on click.
    if (templateId === appliedTemplateId || pendingTemplateId !== null) return;
    setPendingTemplateId(templateId);
    const basePath = getBusinessPath(business.slug) || '/';
    router.push(`${basePath}?previewTheme=${templateId}`);
  };

  return (
    <div className={settingsStyles.sectionArea}>
      <div className={settingsStyles.businessHero}>
        <div className={settingsStyles.businessHeroIcon}>
          <Icon size={28}>dashboard_customize</Icon>
        </div>
        <div>
          <h2 className={settingsStyles.businessHeroTitle}>Templates</h2>
          <p className={settingsStyles.businessHeroSubtitle}>
            Elegí una plantilla para tu tienda. Podés cambiarla cuando quieras.
          </p>
        </div>
      </div>

      {business.storeType && topRecommendation ? (
        <p className={styles.contextNote}>
          Recomendaciones para <strong>{business.storeType}</strong>. El porcentaje indica qué tan
          bien encaja cada plantilla con tu tipo de negocio.
        </p>
      ) : null}

      <div className={styles.grid}>
        {recommendations.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            recommended={template.id === topRecommendation?.id}
            applied={template.id === appliedTemplateId}
            pending={pendingTemplateId === template.id}
            disabled={pendingTemplateId !== null || template.id === appliedTemplateId}
            onSelect={() => handleSelect(template.id)}
          />
        ))}
      </div>
    </div>
  );
}

function getActionLabel(applied: boolean, pending: boolean): string {
  if (applied) return 'En uso';
  if (pending) return 'Cargando...';
  return 'Vista previa';
}

interface TemplateCardProps {
  template: StorefrontTemplateRecommendation;
  recommended: boolean;
  applied: boolean;
  pending: boolean;
  disabled: boolean;
  onSelect: () => void;
}

function TemplateCard({
  template,
  recommended,
  applied,
  pending,
  disabled,
  onSelect,
}: TemplateCardProps) {
  const actionLabel = getActionLabel(applied, pending);

  return (
    <Card variant="outlined" className={styles.card} data-testid={`template-card-${template.id}`}>
      <div
        className={styles.previewImage}
        data-testid={`template-preview-image-${template.id}`}
        role="img"
        aria-label={`Vista previa de ${template.name}`}
        style={
          {
            '--template-preview-image': `url(${template.previewImage})`,
          } as CSSProperties
        }
      />

      <div className={styles.cardTop}>
        <div>
          <div className={styles.titleRow}>
            <h3 className={styles.name}>{template.name}</h3>
            {applied ? (
              <span
                className={styles.appliedBadge}
                aria-label={`Plantilla ${template.name} aplicada`}
              >
                Aplicado
              </span>
            ) : null}
            {recommended ? <span className={styles.recommendedBadge}>Recomendado</span> : null}
          </div>
          <p className={styles.tagline}>{template.tagline}</p>
        </div>
        <div
          className={styles.percentage}
          aria-label={`Recomendación ${template.recommendationPercentage}%`}
        >
          <span className={styles.percentageValue}>{template.recommendationPercentage}%</span>
          <span className={styles.percentageLabel}>para tu negocio</span>
        </div>
      </div>

      <div className={styles.percentageTrack} aria-hidden="true">
        <span
          className={styles.percentageFill}
          style={{ width: `${template.recommendationPercentage}%` }}
        />
      </div>

      <p className={styles.description}>{template.description}</p>

      <div className={styles.features}>
        {template.features.map((feature) => (
          <span key={feature} className={styles.featureChip}>
            {feature}
          </span>
        ))}
      </div>

      <div className={styles.metaRow}>
        <span className={styles.emphasisBadge}>
          Enfoque: {STOREFRONT_TEMPLATE_EMPHASIS_LABELS[template.emphasis]}
        </span>
      </div>

      <p className={styles.bestFor}>
        <strong>Mejor para:</strong> {template.bestFor}
      </p>

      <Button
        variant={pending ? 'tonal' : 'outlined'}
        onClick={onSelect}
        disabled={disabled}
        aria-busy={pending}
        className={styles.selectButton}
      >
        {actionLabel}
      </Button>
    </Card>
  );
}
