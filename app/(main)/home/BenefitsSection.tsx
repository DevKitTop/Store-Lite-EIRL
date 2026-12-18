import styles from './BenefitsSection.module.css';

/**
 * T4 — `#beneficios` grid, mirroring `docs/template/store-lite-landing-v3.html`
 * lines 828-858. Copy is the template's; icons are the template's inline SVGs
 * rendered as data, one per card, decorative only.
 */

const FEATURES = [
  {
    title: 'Tu tienda online',
    copy: 'Un espacio propio para mostrar tu negocio, tus productos y lo que hace especial a tu marca.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M3 9 5 4h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6" />
      </svg>
    ),
  },
  {
    title: 'Catálogo ordenado',
    copy: 'Agrega tus productos, organiza la información y presenta tu catálogo con claridad.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M4 5h16v14H4zM8 9h8M8 13h5" />
        <path d="m15 16 2 2 4-5" />
      </svg>
    ),
  },
  {
    title: 'Pagos online',
    copy: 'Ofrece a tus clientes una forma práctica de completar sus compras con los medios habilitados.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18M7 15h4" />
      </svg>
    ),
  },
  {
    title: 'Pedidos en orden',
    copy: 'Consulta y administra los pedidos de tu tienda desde un mismo lugar.',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M4 5h16v15H4zM8 9h8M8 13h8M8 17h4" />
        <path d="m16 3 2 2 3-3" />
      </svg>
    ),
  },
] as const;

export default function BenefitsSection() {
  return (
    <section className={styles.section} id="beneficios" aria-labelledby="beneficios-title">
      <div className={styles.container}>
        <div className={`${styles.sectionHead} ${styles.center}`}>
          <span className={styles.eyebrow}>
            <span className={styles.dot} aria-hidden="true" /> Lo esencial, bien hecho
          </span>
          <h2 className={styles.heading} id="beneficios-title">
            Todo lo que necesitas.
            <br />
            <span className={styles.gradientText}>Nada que te complique.</span>
          </h2>
          <p className={styles.lead}>
            Una tienda fácil de entender para ti y fácil de usar para tus clientes.
          </p>
        </div>

        <div className={styles.grid}>
          {FEATURES.map((feature) => (
            <article className={styles.card} key={feature.title} data-motion>
              <div className={styles.icon}>{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
