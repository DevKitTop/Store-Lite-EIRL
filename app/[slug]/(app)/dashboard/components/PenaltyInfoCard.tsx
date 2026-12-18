import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import styles from './PenaltyInfoCard.module.css';

interface PenaltyInfoCardProps {
  businessSlug: string;
}

export function PenaltyInfoCard({ businessSlug }: PenaltyInfoCardProps) {
  return (
    <section className={styles.card} aria-label="Estado de multas">
      <div className={styles.iconTile}>
        <ShieldCheck size={22} aria-hidden="true" />
      </div>
      <div className={styles.body}>
        <strong className={styles.title}>Sin multas activas</strong>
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
