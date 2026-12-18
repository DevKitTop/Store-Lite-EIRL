'use client';

import type { CSSProperties } from 'react';
import styles from './MarketingPanel.module.css';

interface Feature {
  title: string;
  subtitle: string;
  icon: string;
  tag: string;
}

/** Four feature cards pinned by spec R4 (mockup icon set). */
const FEATURES: Feature[] = [
  { title: 'Tu tienda', subtitle: 'Lista para vender', icon: 'storefront', tag: 'tienda' },
  { title: 'Pagos simples', subtitle: 'Directos a tu cuenta', icon: 'payments', tag: 'pagos' },
  { title: 'Inventario', subtitle: 'Siempre al día', icon: 'inventory_2', tag: 'inventario' },
  { title: 'Pedidos', subtitle: 'Bajo control', icon: 'receipt_long', tag: 'pedidos' },
];

/** Feature grid — four cards with exact titles/subtitles (R4). */
export default function FeatureGrid() {
  return (
    <div className={styles.featureGrid}>
      {FEATURES.map((feature, index) => (
        <div
          key={feature.title}
          className={styles.featureCard}
          data-auth-tag={feature.tag}
          style={{ '--i': index } as CSSProperties}
        >
          <div className={styles.iconChip}>
            <span className="material-symbols-rounded" aria-hidden="true">
              {feature.icon}
            </span>
          </div>
          <h4>{feature.title}</h4>
          <p>{feature.subtitle}</p>
        </div>
      ))}
    </div>
  );
}
