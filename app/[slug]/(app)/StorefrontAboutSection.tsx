'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import type { StorefrontColorScheme, StorefrontTheme } from '@/core/storefront';
import { createDefaultStorefrontTheme } from '@/core/storefront';
import {
  BusinessPreviewCard,
  SocialLinksRow,
} from '@/shared/components/business/BusinessPreviewCard';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import type { PublicBusiness } from '@/types/business';
import StorefrontTrustBadge from './components/StorefrontTrustBadge';
import styles from './storefrontAbout.module.css';

const UNVERIFIED_VERIFICATION_TOOLTIP =
  'Verificación pendiente: el negocio debe completar la validación del RUC con SUNAT y la confirmación del celular por OTP.';

export type VerificationTone = 'verified' | 'pending' | 'unverified' | 'rejected';

export interface VerificationConfig {
  label: string;
  icon: string;
  tone: VerificationTone;
}

/**
 * Traduce cualquier estado de verificación a un badge real (design D3, spec R2).
 * Valores desconocidos/nulos caen a "Sin verificar" — el estilo "Verificado"
 * nunca se muestra para otro estado.
 */
export function getVerificationConfig(status: string | null | undefined): VerificationConfig {
  switch (status) {
    case 'verified':
      return { label: 'Verificado', icon: 'verified', tone: 'verified' };
    case 'pending':
      return { label: 'En verificación', icon: 'hourglass_top', tone: 'pending' };
    case 'rejected':
      return { label: 'No verificado', icon: 'cancel', tone: 'rejected' };
    default:
      return { label: 'Sin verificar', icon: 'info', tone: 'unverified' };
  }
}

// ─── Detail rows (each handles its own null-state) ─────────────────────────

const STORE_TYPE_LABELS: Record<string, string> = {
  store: 'Tienda',
  service: 'Servicios',
  consultancy: 'Consultoría',
};

export function formatStoreType(storeType: string | null): string {
  const value = storeType?.trim();
  if (!value) return '';
  return STORE_TYPE_LABELS[value.toLowerCase()] ?? value;
}

function DireccionRow({ address }: { address: string | null }) {
  if (!address) return null;
  return (
    <div className={styles.detailItem}>
      <strong>Dirección:</strong>
      <div className={styles.detailValue}>
        <Icon size={18} aria-hidden="true">
          location_on
        </Icon>
        <span>{address}</span>
      </div>
    </div>
  );
}

function TipoRow({ value }: { value: string }) {
  if (!value) return null;
  return (
    <div className={styles.detailItem}>
      <strong>Tipo:</strong>
      <div className={styles.detailValue}>
        <Icon size={18} aria-hidden="true">
          storefront
        </Icon>
        <span>{value}</span>
      </div>
    </div>
  );
}

function CorreoRow({ email }: { email: string | null }) {
  if (!email) return null;
  return (
    <div className={styles.detailItem}>
      <strong>Correo:</strong>
      <a
        className={`${styles.contactLink} ${styles.detailValue}`}
        href={`mailto:${email}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Enviar correo a ${email}`}
      >
        <Icon size={18} aria-hidden="true">
          mail
        </Icon>
        <span>{email}</span>
      </a>
    </div>
  );
}

function WhatsAppRow({ phoneNumber, phoneDigits }: { phoneNumber: string; phoneDigits: string }) {
  if (!phoneDigits) return null;
  return (
    <div className={styles.detailItem}>
      <strong>WhatsApp:</strong>
      <a
        className={`${styles.contactLink} ${styles.detailValue}`}
        href={`https://wa.me/${phoneDigits}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`WhatsApp al ${phoneNumber}`}
      >
        <Icon size={18} aria-hidden="true">
          chat
        </Icon>
        <span>{phoneNumber}</span>
      </a>
    </div>
  );
}

function VerificationBadgeRow({
  verification,
  trustSignal,
}: {
  verification: VerificationConfig;
  trustSignal: BusinessTrustScore | null;
}) {
  return (
    <div className={styles.verificationGroup} data-testid="about-verification-footer">
      <StorefrontTrustBadge trustSignal={trustSignal} />
      <div
        className={`${styles.verificationBadge} ${styles[verification.tone]}`}
        title={verification.tone === 'unverified' ? UNVERIFIED_VERIFICATION_TOOLTIP : undefined}
      >
        <Icon className={styles.verificationIcon} size={18}>
          {verification.icon}
        </Icon>
        <span className={styles.verificationTitle}>{verification.label}</span>
      </div>
    </div>
  );
}

function SocialLinksSection({ links }: { links: Record<string, string> }) {
  if (!Object.values(links).some((url) => url.trim())) return null;

  return (
    <div style={{ marginTop: '1rem' }}>
      <SocialLinksRow links={links} isDark={false} />
    </div>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────

interface StorefrontAboutSectionProps {
  business: PublicBusiness;
  storefrontTheme: StorefrontTheme | null | undefined;
  previewCardTheme: StorefrontTheme | null | undefined;
  storefrontColorScheme?: StorefrontColorScheme;
  isOwner: boolean;
  trustSignal?: BusinessTrustScore | null;
}

/** Sección "Nosotros" del storefront (público). */
export function StorefrontAboutSection({
  business,
  storefrontTheme,
  previewCardTheme,
  storefrontColorScheme,
  isOwner,
  trustSignal = null,
}: StorefrontAboutSectionProps) {
  const verification = getVerificationConfig(business.verificationStatus);
  // Only the store's own contact number. The legal representative's phone is
  // personal data and is no longer part of the public projection.
  const phoneNumber = business.whatsappNumber ?? '';
  const phoneDigits = phoneNumber.replace(/\D/g, '');
  const typeValue = formatStoreType(business.storeType);

  return (
    <div className={styles.container}>
      <div className={styles.grid}>
        <div className={styles.contentColumn}>
          <div className={styles.infoCard}>
            <h2 className={styles.infoTitle}>Sobre nosotros</h2>

            <div className={styles.infoBody} data-testid="business-info-body">
              <section className={styles.descriptionSection} data-testid="business-description">
                {business.description && (
                  <p className={styles.description}>{business.description}</p>
                )}
              </section>

              <section className={styles.businessDetails} data-testid="business-details">
                <div className={styles.detailsGrid}>
                  <DireccionRow address={business.address} />
                  <TipoRow value={typeValue} />
                  <CorreoRow email={business.email} />
                  <WhatsAppRow phoneNumber={phoneNumber} phoneDigits={phoneDigits} />
                </div>
                <SocialLinksSection links={business.socialLinks ?? {}} />
              </section>
            </div>

            <div className={styles.verificationFooter}>
              <VerificationBadgeRow verification={verification} trustSignal={trustSignal} />
            </div>
          </div>
        </div>

        <div className={styles.cardColumn}>
          <div className={styles.previewCard}>
            <BusinessPreviewCard
              commercialName={business.name}
              sector={business.storeType || ''}
              country={business.country || ''}
              city={business.city || ''}
              address={business.address || ''}
              email={business.email || ''}
              description={business.description || ''}
              taxId={business.taxId || ''}
              logoPreview={business.logoUrl}
              storefrontTheme={
                previewCardTheme || storefrontTheme || createDefaultStorefrontTheme()
              }
              colorScheme={storefrontColorScheme}
              showDownloadButton={isOwner}
              socialLinks={business.socialLinks ?? {}}
              whatsappNumber={business.whatsappNumber ?? undefined}
              verificationStatus={business.verificationStatus ?? undefined}
              coverImageUrl={business.coverImageUrl ?? null}
              storeType={business.storeType ?? undefined}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
