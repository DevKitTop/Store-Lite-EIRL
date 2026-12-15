import styles from './PaymentMethodsSection.module.css';

/**
 * Payment-methods marquee from the animated landing template
 * (`docs/template/StoreLite · Landing (oscuro y claro).html`, section `.ts`).
 *
 * The accessible list is rendered once; a visually hidden, `aria-hidden` clone
 * duplicates it so `LandingMotion` can loop the track seamlessly. The markup
 * stays server rendered — motion is a progressive enhancement.
 */

const METHODS = [
  { label: 'Yape', kind: 'yape' },
  { label: 'Plin', kind: 'text' },
  { label: 'Visa', kind: 'card' },
  { label: 'Mastercard', kind: 'card' },
  { label: 'Culqi · PCI DSS', kind: 'shield' },
  { label: 'Boleta electrónica', kind: 'receipt' },
  { label: 'Factura electrónica', kind: 'receipt' },
  { label: 'Subdominio gratis', kind: 'link' },
  { label: 'Chat en tiempo real', kind: 'chat' },
] as const;

function MethodIcon({ kind }: { kind: (typeof METHODS)[number]['kind'] }) {
  const common = {
    'aria-hidden': 'true' as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    viewBox: '0 0 24 24',
  };

  if (kind === 'yape') return <i className={styles.yapeDot} aria-hidden="true" />;
  if (kind === 'text') return null;
  if (kind === 'card') {
    return (
      <svg {...common}>
        <path d="M3 6h18v12H3zM3 10h18M7 15h4" />
      </svg>
    );
  }
  if (kind === 'shield') {
    return (
      <svg {...common}>
        <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4" />
      </svg>
    );
  }
  if (kind === 'receipt') {
    return (
      <svg {...common}>
        <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6" />
      </svg>
    );
  }
  if (kind === 'link') {
    return (
      <svg {...common}>
        <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 4h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1zM8 9h8M8 13h5" />
    </svg>
  );
}

function MethodList({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul
      className={styles.track}
      {...(hidden
        ? { 'aria-hidden': 'true' as const, 'data-marquee-clone': '' }
        : { 'aria-label': 'Cobra como prefieren tus clientes', 'data-marquee-track': '' })}
    >
      {METHODS.map((method) => (
        <li className={styles.item} key={method.label} data-marquee-item>
          <MethodIcon kind={method.kind} />
          <span>{method.label}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PaymentMethodsSection() {
  return (
    <section className={styles.strip} aria-labelledby="payment-methods-title">
      <div className={styles.container}>
        <div className={styles.inner} data-motion>
          <h2 className={styles.label} id="payment-methods-title">
            Cobra como prefieren tus clientes
          </h2>
          <div className={styles.viewport} data-marquee-viewport>
            <div className={styles.runner} data-marquee-runner>
              <MethodList />
              <MethodList hidden />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
