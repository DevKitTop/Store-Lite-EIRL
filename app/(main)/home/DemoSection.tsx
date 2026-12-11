import Link from 'next/link';
import styles from './DemoSection.module.css';

/**
 * T5 — `#demo` split, mirroring `docs/template/store-lite-landing-v3.html`
 * lines 860-890. The storefront window is an illustration, so it is exposed as
 * a single labelled image; its pastel art and banner gradient are fixed on
 * purpose so the demo looks like a real screenshot in both themes.
 */

const CHECKS = [
  'Presenta tus productos con fotos, precios y detalles.',
  'Facilita la navegación desde celulares y computadoras.',
  'Comparte el enlace de tu tienda donde están tus clientes.',
] as const;

export default function DemoSection() {
  return (
    <section className={styles.section} id="demo" aria-labelledby="demo-title">
      <div className={`${styles.container} ${styles.grid}`}>
        <div className={styles.copy} data-motion>
          <span className={styles.eyebrow}>
            <span className={styles.dot} aria-hidden="true" /> Mira cómo se ve
          </span>
          <h2 className={styles.heading} id="demo-title">
            Una tienda que se siente <span className={styles.gradientText}>tuya.</span>
          </h2>
          <p className={styles.lead}>
            Tus clientes entran, descubren tus productos y realizan su compra desde una tienda
            diseñada para verse bien en cualquier pantalla.
          </p>
          <ul className={styles.checkList}>
            {CHECKS.map((check) => (
              <li key={check}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
                {check}
              </li>
            ))}
          </ul>
          <Link className={styles.cta} href="#pricing">
            Quiero tener mi tienda <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div
          className={styles.window}
          role="img"
          aria-label="Ejemplo visual de una tienda de productos"
          data-motion
        >
          <div className={styles.top}>
            <span>Vista de tienda · Ejemplo ilustrativo</span>
            <span aria-hidden="true">● ● ●</span>
          </div>

          <div className={styles.store}>
            <div className={styles.banner}>
              <div className={styles.bannerCopy}>
                <small>Hecho para descubrir</small>
                <strong>Encuentra algo que te encante.</strong>
                <span>Explora nuestra selección de productos.</span>
              </div>
            </div>

            <div className={styles.catalog}>
              <div className={styles.catalogHead}>
                <strong>Favoritos de la tienda</strong>
                <span>Ver todos →</span>
              </div>
              <div className={styles.products}>
                <div className={styles.product}>
                  <div className={`${styles.art} ${styles.artA}`}>
                    <div className={`${styles.obj} ${styles.jacket}`} />
                  </div>
                  <strong>Chaqueta Nórdica</strong>
                  <span>S/ 149.00</span>
                </div>
                <div className={styles.product}>
                  <div className={`${styles.art} ${styles.artB}`}>
                    <div className={`${styles.obj} ${styles.vase}`} />
                  </div>
                  <strong>Jarrón Arena</strong>
                  <span>S/ 69.00</span>
                </div>
                <div className={styles.product}>
                  <div className={`${styles.art} ${styles.artC}`}>
                    <div className={`${styles.obj} ${styles.watch}`} />
                  </div>
                  <strong>Reloj Minimal</strong>
                  <span>S/ 119.00</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
