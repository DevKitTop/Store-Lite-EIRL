import { Icon } from '@/shared/components/ui/data-display/Icon';
import type { PublicBusiness } from '@/types/business';
import styles from './MinimalistAnnouncementBar.module.css';

interface MinimalistAnnouncementBarProps {
  business: PublicBusiness;
}

const STORE_TYPE_LABELS: Record<string, string> = {
  store: 'Tienda',
  service: 'Servicios',
  consultancy: 'Consultoría',
};

export function MinimalistAnnouncementBar({ business }: MinimalistAnnouncementBarProps) {
  const storeLocation =
    [business.distrito, business.provincia || business.city]
      .filter(
        (location, index, locations) => location?.trim() && locations.indexOf(location) === index,
      )
      .join(', ') ||
    business.address?.trim() ||
    'Ubicación no especificada';
  const storeType =
    (business.storeType && STORE_TYPE_LABELS[business.storeType.toLowerCase()]) ||
    business.storeType ||
    'Tienda';
  const whatsappDigits = business.whatsappNumber?.replace(/\D/g, '');

  return (
    <div className={styles.bar} data-testid="minimalist-announcement-bar">
      {whatsappDigits ? (
        <a
          className={styles.contact}
          href={`https://wa.me/${whatsappDigits}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contactar por WhatsApp"
        >
          <Icon size={16} aria-hidden="true">
            call
          </Icon>
          <span>{business.whatsappNumber}</span>
        </a>
      ) : null}

      <div className={styles.center}>
        <span className={styles.message}>
          {business.name} | {storeType}
        </span>
      </div>
      <span className={styles.location} title={storeLocation} data-testid="store-location">
        {storeLocation}
      </span>
    </div>
  );
}
