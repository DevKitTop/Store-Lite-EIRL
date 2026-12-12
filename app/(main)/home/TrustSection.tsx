import styles from './TrustSection.module.css';

/**
 * T8 — `#confianza` trust grid, mirroring `docs/template/store-lite-landing-v3.html`
 * lines 1082-1094 (section head + 3 cards). Copy keeps the repo's real security
 * facts (Culqi PCI DSS, SSL, no per-sale commissions) instead of the template's
 * generic cards, per D3.
 */

const TRUST_ITEMS = [
  {
    title: 'Pagos seguros',
    copy: 'Cobros con tarjeta procesados por Culqi, con estándar PCI DSS y el dinero directo a tu cuenta.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" />
        <path d="m8.5 12 2.2 2.2 4.8-5" />
      </svg>
    ),
  },
  {
    title: 'Datos protegidos',
    copy: 'Tu tienda opera con SSL y los datos de tus clientes viajan cifrados.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </svg>
    ),
  },
  {
    title: 'Información transparente',
    copy: 'Planes, condiciones y políticas claras antes de empezar, sin comisiones por venta.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6M12 7.5v.5" />
      </svg>
    ),
  },
] as const;

export default function TrustSection() {
  return (
    <section className={styles.section} id="confianza" aria-labelledby="confianza-title">
      <div className={styles.container}>
        <div className={`${styles.sectionHead} ${styles.center}`} data-motion>
          <span className={styles.eyebrow}>
            <span className={styles.dot} />
            Sin complicaciones
          </span>
          <h2 className={styles.heading} id="confianza-title">
            Tu tienda, con lo necesario
            <br />
            <span className={styles.gradientText}>para empezar tranquilo.</span>
          </h2>
        </div>

        <div className={styles.trustRow}>
          {TRUST_ITEMS.map((item) => (
            <article className={styles.trustCard} key={item.title} data-motion>
              <div className={styles.icon}>{item.icon}</div>
              <div>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
