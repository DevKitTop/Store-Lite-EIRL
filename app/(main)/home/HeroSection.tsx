import Link from 'next/link';

import styles from './HeroSection.module.css';

const POINTS = ['Catálogo online', 'Pedidos organizados', 'Pagos online'] as const;

const PRODUCTS = [
  { name: 'Bolso Aura', photo: styles.photoBag, price: 'S/ 89.00', shape: styles.shapeBag },
  { name: 'Vaso Nube', photo: styles.photoCup, price: 'S/ 45.00', shape: styles.shapeCup },
  { name: 'Urban Classic', photo: styles.photoShoe, price: 'S/ 129.00', shape: styles.shapeShoe },
] as const;

export default function HeroSection() {
  return (
    <section className={styles.hero} id="inicio">
      <div className={`${styles.blob} ${styles.blob1}`} aria-hidden="true" />
      <div className={`${styles.blob} ${styles.blob2}`} aria-hidden="true" />

      <div className={styles.container}>
        <div className={styles.grid}>
          <div className={styles.copy} data-motion-hero>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              Tu negocio, ahora en línea
            </span>

            <h1 className={styles.title}>
              Tu tienda online.
              <span className={`${styles.titleLine} ${styles.gradientText}`}>
                Simple, rápida y directa.
              </span>
            </h1>

            <p className={styles.lead}>
              Presenta tus productos, recibe pedidos y ofrece a tus clientes una experiencia de
              compra profesional. Sin complicarte con tecnología.
            </p>

            <div className={styles.actions}>
              <Link href="/auth" className={`${styles.btn} ${styles.btnPrimary}`}>
                Crear cuenta gratis <span aria-hidden="true">→</span>
              </Link>
              <Link href="#demo" className={`${styles.btn} ${styles.btnSecondary}`}>
                Ver una tienda de ejemplo <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className={styles.note}>
              <svg
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
              Crear tu cuenta es gratis. Elige un plan para publicar tu tienda.
            </div>

            <div className={styles.points}>
              {POINTS.map((point) => (
                <span className={styles.pill} key={point}>
                  <span className={styles.pillDot} aria-hidden="true" />
                  {point}
                </span>
              ))}
            </div>
          </div>

          <div
            className={styles.stage}
            role="img"
            aria-label="Vista ilustrativa de una tienda online creada con Store Lite"
            data-motion-hero
          >
            <div className={styles.stageGlow} aria-hidden="true" />

            <div className={styles.browser} aria-hidden="true">
              <div className={styles.browserTop}>
                <div className={styles.dots}>
                  <i />
                  <i />
                  <i />
                </div>
                <div className={styles.address}>mitienda.storelite.app</div>
                <span className={styles.addressSpacer} />
              </div>

              <div className={styles.browserContent}>
                <div className={styles.shopNav}>
                  <div className={styles.shopLogo}>
                    <span>MÍA</span> <span className={styles.logoAccent}>STUDIO</span>
                  </div>
                  <div className={styles.shopLinks}>
                    <span>Inicio</span>
                    <span>Productos</span>
                    <span>Nosotros</span>
                  </div>
                  <div className={styles.shopActions}>
                    <svg fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                      <circle cx="11" cy="8" r="3.5" />
                      <path d="M4 20c.7-3.3 3-5 7-5s6.3 1.7 7 5" />
                    </svg>
                    <svg fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                      <path d="M5 8h14l-1 12H6L5 8Z" />
                      <path d="M9 8a3 3 0 0 1 6 0" />
                    </svg>
                  </div>
                </div>

                <div className={styles.shopHero}>
                  <div className={styles.shopHeroCopy}>
                    <small>Nueva colección</small>
                    <strong>Detalles que hablan de ti.</strong>
                    <span>Encuentra eso que estabas buscando.</span>
                  </div>
                  <div className={styles.shopHeroArt}>
                    <div className={styles.artCircle} />
                    <div className={styles.artBottle} />
                    <div className={styles.artLeaf} />
                    <div className={`${styles.artLeaf} ${styles.artLeafTwo}`} />
                  </div>
                </div>

                <div className={styles.shopSectionTitle}>
                  <strong>Productos destacados</strong>
                  <span>Ver catálogo completo →</span>
                </div>

                <div className={styles.productRow}>
                  {PRODUCTS.map((product) => (
                    <div className={styles.productMini} key={product.name}>
                      <div className={`${styles.productPhoto} ${product.photo}`}>
                        <div className={product.shape} />
                      </div>
                      <strong>{product.name}</strong>
                      <span>{product.price}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={`${styles.floatingTag} ${styles.tagOne}`} aria-hidden="true">
              <span className={styles.floatingIcon}>
                <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M5 7h14v13H5zM8 7V4h8v3M8 12h8M8 16h5" />
                </svg>
              </span>
              <div>
                <strong>Tu catálogo, ordenado</strong>
                <span>Productos en un solo lugar</span>
              </div>
            </div>

            <div className={`${styles.floatingTag} ${styles.tagTwo}`} aria-hidden="true">
              <span className={styles.floatingIcon}>
                <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M4 6h16v12H4zM8 10h8M8 14h5" />
                </svg>
              </span>
              <div>
                <strong>Compra sencilla</strong>
                <span>Una experiencia clara</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
