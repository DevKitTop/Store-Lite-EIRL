import { AlertTriangle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import styles from './PenaltyInfoCard.module.css';

interface PenaltyInfoCardProps {
  businessSlug: string;
  activePenaltiesCount?: number;
}

export function PenaltyInfoCard({ businessSlug, activePenaltiesCount = 0 }: PenaltyInfoCardProps) {
  const hasPenalties = activePenaltiesCount > 0;
  let titleText = 'Sin multas activas';
  if (hasPenalties) {
    titleText =
      activePenaltiesCount === 1
        ? '1 multa pendiente'
        : `${activePenaltiesCount} multas pendientes`;
  }

  return (
    <section
      className={`${styles.card} ${hasPenalties ? styles.cardAlert : ''}`}
      aria-label="Estado de multas"
    >
      <div className={`${styles.iconTile} ${hasPenalties ? styles.iconTileAlert : ''}`}>
        {hasPenalties ? (
          <AlertTriangle size={22} aria-hidden="true" />
        ) : (
          <ShieldCheck size={22} aria-hidden="true" />
        )}
      </div>
      <div className={styles.body}>
        <strong className={styles.title}>{titleText}</strong>
        <p className={styles.description}>
          Si un pedido pagado se retrasa en prepararse, se aplica una multa.
        </p>
        <Link href={`/${businessSlug}/dashboard/penalties`} className={styles.link}>
          Ver reglas y estado →
        </Link>
      </div>
    </section>
  );
}
