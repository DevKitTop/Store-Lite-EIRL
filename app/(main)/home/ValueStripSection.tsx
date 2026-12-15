import styles from './ValueStripSection.module.css';

/**
 * T3 — value strip from `docs/template/store-lite-landing-v3.html` (lines
 * 809-826). It sits flush under the hero and makes three product promises with
 * no fabricated numbers.
 */
export default function ValueStripSection() {
  return (
    <section className={styles.strip} aria-label="Lo esencial para tu tienda">
      <div className={styles.container}>
        <div className={styles.inner} data-motion>
          <div className={styles.item}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              aria-hidden="true"
            >
              <path d="M3 9 5 4h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6" />
            </svg>
            <div>
              <strong>Tu propia tienda</strong>
              <span>Un espacio para tu negocio</span>
            </div>
          </div>
          <div className={styles.item}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 10h18M7 15h4" />
            </svg>
            <div>
              <strong>Compras más fáciles</strong>
              <span>Un recorrido claro para tus clientes</span>
            </div>
          </div>
          <div className={styles.item}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              aria-hidden="true"
            >
              <path d="M4 7h16v13H4zM8 7V4h8v3M8 12h8M8 16h5" />
            </svg>
            <div>
              <strong>Todo más ordenado</strong>
              <span>Productos y pedidos en un lugar</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
