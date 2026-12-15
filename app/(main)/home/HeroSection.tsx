import Link from 'next/link';

import styles from './HeroSection.module.css';

const MICRO_CHECKS = [
  { label: 'Primer mes gratis', bold: true },
  { label: 'Boleta y factura electrónica', bold: false },
  { label: 'Sin permanencia', bold: false },
] as const;

const PRODUCTS = [
  { name: 'Polo básico', photo: styles.photoCup, price: 'S/ 59.00', shape: styles.shapeCup },
  { name: 'Mochila andina', photo: styles.photoBag, price: 'S/ 89.00', shape: styles.shapeBag },
] as const;

const CHART_BARS = [
  { height: '38%', active: false },
  { height: '52%', active: false },
  { height: '76%', active: false },
  { height: '46%', active: false },
  { height: '64%', active: false },
  { height: '92%', active: true },
  { height: '40%', active: false },
] as const;

const RECENT_ORDERS = [
  { id: '#1042', customer: 'Ana R.', amount: 'S/ 186.00', status: 'Pagado', tone: 'ok' },
  { id: '#1041', customer: 'Carlos M.', amount: 'S/ 94.50', status: 'Pagado', tone: 'ok' },
  { id: '#1040', customer: 'Lucía P.', amount: 'S/ 59.00', status: 'Enviado', tone: 'info' },
] as const;

const TOASTS = [
  {
    title: 'Nuevo pedido · S/ 186.00',
    subtitle: 'Pagado con Yape · hace 2 min',
    delay: '0s',
    icon: 'bell',
  },
  {
    title: 'Boleta B001-000125 emitida',
    subtitle: 'Comprobante electrónico generado',
    delay: '4s',
    icon: 'receipt',
  },
  {
    title: 'Stock actualizado',
    subtitle: 'Polo básico: quedan 3 unidades',
    delay: '8s',
    icon: 'box',
  },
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
              Para negocios con RUC en Perú
            </span>

            <h1 className={styles.title}>
              Vende online y cobra con <span className={styles.gradientText}>Yape</span>, sin
              programar
            </h1>

            <p className={styles.lead}>
              Crea tu tienda gratis en minutos y vende tu primer mes sin pagar el plan. Cobra con
              Yape y tarjeta, y emite boleta o factura electrónica en cada venta.
            </p>

            <div className={styles.actions}>
              <Link href="/auth" className={`${styles.btn} ${styles.btnPrimary}`}>
                <span className={styles.btnShimmer} data-hero-shimmer aria-hidden="true" />
                Crear mi tienda gratis{' '}
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <Link href="#como-funciona" className={`${styles.btn} ${styles.btnSecondary}`}>
                Ver cómo funciona
              </Link>
            </div>

            <div className={styles.microChecks}>
              {MICRO_CHECKS.map((item) => (
                <span className={styles.microCheck} key={item.label}>
                  <svg
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                  {item.bold ? <strong>{item.label}</strong> : item.label}
                </span>
              ))}
            </div>
          </div>

          <div
            className={styles.stage}
            role="img"
            aria-label="Vista ilustrativa del panel de ventas y tienda online creada con Store Lite"
            data-motion-hero
          >
            <div className={styles.stageGlow} aria-hidden="true" />

            <div className={styles.win} data-hero-win aria-hidden="true">
              <div className={styles.winBar}>
                <div className={styles.dots}>
                  <i />
                  <i />
                  <i />
                </div>
                <span className={styles.winTitle}>
                  <i className={styles.liveDot} data-hero-live /> Panel de mi tienda · en vivo
                </span>
              </div>
              <div className={styles.winKpis}>
                <div className={styles.kpiCard}>
                  <b>S/ 1,240</b>
                  <small>Ventas hoy</small>
                </div>
                <div className={styles.kpiCard}>
                  <b>36</b>
                  <small>Pedidos nuevos</small>
                </div>
                <div className={styles.kpiCard}>
                  <b>128</b>
                  <small>Visitas hoy</small>
                </div>
              </div>
              <div className={styles.winChart}>
                {CHART_BARS.map((bar, index) => (
                  <i
                    key={index}
                    data-hero-bar
                    className={`${styles.chartBar} ${bar.active ? styles.chartBarActive : ''}`}
                    style={{ height: bar.height }}
                  />
                ))}
              </div>
            </div>

            <div className={styles.phone} aria-hidden="true">
              <div className={styles.phoneHeader}>
                <div className={styles.shopLogo}>Tienda Aurora</div>
                <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path d="M5 8h14l-1 12H6L5 8Z" />
                  <path d="M9 8a3 3 0 0 1 6 0" />
                </svg>
              </div>

              <div className={styles.phoneHero}>
                <strong>Nueva colección</strong>
                <span>Envíos a todo el Perú</span>
              </div>

              <div className={styles.phoneProducts}>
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

              <div className={styles.yapeBadge} data-hero-yape>
                Pagar con Yape
              </div>
            </div>

            <div className={styles.ordersCard} aria-hidden="true">
              <h4>Pedidos recientes</h4>
              {RECENT_ORDERS.map((order) => (
                <div className={styles.orderRow} key={order.id}>
                  <span>
                    <b>{order.id}</b> {order.customer}
                  </span>
                  <span>{order.amount}</span>
                  <span
                    className={`${styles.orderPill} ${
                      order.tone === 'ok' ? styles.orderPillOk : styles.orderPillInfo
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
              ))}
            </div>

            {TOASTS.map((toast, index) => (
              <div
                key={toast.title}
                data-hero-toast
                className={`${styles.toast} ${index === 0 ? styles.toastFirst : ''}`}
                aria-hidden="true"
              >
                <div className={styles.toastIcon}>
                  {toast.icon === 'bell' && (
                    <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />
                    </svg>
                  )}
                  {toast.icon === 'receipt' && (
                    <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6" />
                    </svg>
                  )}
                  {toast.icon === 'box' && (
                    <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12L4 7.5M12 12v9" />
                    </svg>
                  )}
                </div>
                <div className={styles.toastBody}>
                  <b>{toast.title}</b>
                  <small>{toast.subtitle}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
