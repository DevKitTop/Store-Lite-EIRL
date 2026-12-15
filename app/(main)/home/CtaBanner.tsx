import Link from 'next/link';

import styles from './CtaBanner.module.css';

export default function CtaBanner() {
  return (
    <>
      <section className={styles.section}>
        <div className={styles.wrap}>
          <div className={styles.panel} data-motion>
            <div className={styles.copy}>
              <h2>Tu negocio merece su espacio en Internet.</h2>
              <p>
                Empieza creando tu cuenta. Tu tienda online puede ser más simple de lo que imaginas.
              </p>
            </div>
            <Link className={styles.btn} href="/auth">
              Crear cuenta gratis <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>
      <div className={styles.mobileCta}>
        <Link className={styles.mobileBtn} href="/auth">
          Crear cuenta gratis <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </>
  );
}
