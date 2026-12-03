import { Icon } from '@/shared/components/ui/data-display/Icon';
import type { PublicBusiness } from '@/types/business';
import styles from './MinimalistAnnouncementBar.module.css';

interface MinimalistAnnouncementBarProps {
  business: PublicBusiness;
}

export function MinimalistAnnouncementBar({ business }: MinimalistAnnouncementBarProps) {
  const message = business.description?.trim() || 'Compra online en nuestra tienda';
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
        <span className={styles.message}>{message}</span>
        <span className={styles.separator} aria-hidden="true" />
        <a className={styles.link} href="#products-grid">
          Ver productos
        </a>
      </div>
    </div>
  );
}
