import { PLAN_PRICES, formatSoles } from '@/shared/billing/planPrices';
import styles from './JourneySection.module.css';

/**
 * T6 — `#como-funciona` scroll story, mirroring
 * `docs/template/store-lite-landing-v3.html` lines 892-1036.
 *
 * The four steps carry the real information and stay readable without
 * JavaScript. The laptop and phone mockups are decorative illustrations, so
 * the whole device column is hidden from assistive tech and driven by
 * `LandingMotion` through `data-journey-*` hooks.
 */

type Mini = 'account' | 'products' | 'plans' | 'live';

interface Step {
  kicker: string;
  title: string;
  description: string;
  meta: string;
  mini: Mini;
  stageLabel: string;
  floatTitle: string;
  floatCopy: string;
}

const STEPS: Step[] = [
  {
    kicker: 'El comienzo',
    title: 'Crea tu cuenta',
    description:
      'Regístrate con Google y completa los datos necesarios para identificar tu negocio. Sin empezar desde cero ni complicarte.',
    meta: 'Un registro claro y guiado',
    mini: 'account',
    stageLabel: 'De una cuenta a tu propia tienda.',
    floatTitle: 'Cuenta creada',
    floatCopy: 'Tu primer paso está listo',
  },
  {
    kicker: 'Dale forma',
    title: 'Sube tus productos',
    description: 'Súbelos uno por uno o importa tu catálogo desde Excel.',
    meta: '169 productos importados',
    mini: 'products',
    stageLabel: 'Organiza y presenta tus productos.',
    floatTitle: 'Catálogo en marcha',
    floatCopy: 'Tus productos toman forma',
  },
  {
    kicker: 'A tu medida',
    title: 'Elige tu plan',
    description:
      'Escoge la capacidad que necesita tu negocio. Ambos planes conservan la experiencia simple de Store Lite.',
    meta: 'Más capacidad cuando la necesitas',
    mini: 'plans',
    stageLabel: 'Elige el espacio para tu negocio.',
    floatTitle: 'Plan a tu medida',
    floatCopy: 'La capacidad que necesitas',
  },
  {
    kicker: 'Ya está lista',
    title: 'Comparte y vende',
    description:
      'Publica tu tienda, comparte su enlace y ofrece a tus clientes una experiencia de compra sencilla.',
    meta: 'Tu negocio, más cerca de tus clientes',
    mini: 'live',
    stageLabel: 'Tu tienda online, lista para tus clientes.',
    floatTitle: 'Tienda publicada',
    floatCopy: 'Lista para compartir',
  },
];

const LITE_PAGO = PLAN_PRICES.lite_pago;
const LITE_PLUS = PLAN_PRICES.lite_plus;

function StepMini({ mini }: { mini: Mini }) {
  switch (mini) {
    case 'account':
      return (
        <div className={styles.mini} aria-hidden="true">
          <span className={styles.miniWindow} />
          <span className={styles.miniLines}>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.miniCheck}>✓</span>
        </div>
      );
    case 'products':
      return (
        <div className={`${styles.mini} ${styles.miniUpload}`} aria-hidden="true">
          <span className={styles.uploadFile}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6" />
            </svg>
            catalogo.xlsx
          </span>
          <span className={styles.uploadCount}>169 productos</span>
          <span className={styles.uploadBar} data-journey-upload-bar>
            <i />
          </span>
        </div>
      );
    case 'plans':
      return (
        <div className={`${styles.mini} ${styles.miniPlans}`} aria-hidden="true">
          <span>{LITE_PAGO.label}</span>
          <span>{LITE_PLUS.label}</span>
        </div>
      );
    case 'live':
      return (
        <div className={`${styles.mini} ${styles.miniLive}`} aria-hidden="true">
          <div className={styles.shareCard}>
            <span className={styles.shareEyebrow}>TU TIENDA ONLINE</span>
            <div className={styles.domainBox}>
              <span className={styles.domainText}>
                <span data-journey-typing>mitienda.storelite.app</span>
                <i className={styles.typeCaret} data-journey-caret />
              </span>
              <span className={styles.shareMini}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M7 17 17 7M8 7h9v9" />
                </svg>
              </span>
            </div>
            <span className={styles.shareHint}>Comparte tu enlace en WhatsApp o tu bio</span>
            <span className={styles.saleRow}>
              {SALE_CHIPS.map((sale) => (
                <span className={styles.saleChip} data-journey-sale key={sale.id}>
                  <span className={styles.saleCheck}>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      aria-hidden="true"
                    >
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                  </span>
                  <span className={styles.saleBody}>
                    <b>{sale.customer}</b>
                    <small>Pago confirmado · {sale.id}</small>
                  </span>
                  <strong>{sale.amount}</strong>
                </span>
              ))}
            </span>
          </div>
        </div>
      );
  }
}

function AccountScene() {
  return (
    <div className={styles.scene} data-journey-scene data-active="true">
      <div className={styles.appbar}>
        <span className={styles.appBrand}>
          <i className={styles.appMark}>S</i> storelite
        </span>
        <span className={styles.appLabel}>Crear cuenta</span>
        <span className={styles.appAvatar}>●</span>
      </div>
      <div className={styles.account}>
        <span className={styles.screenEyebrow}>BIENVENIDO A STORE LITE</span>
        <h4>Tu negocio empieza aquí.</h4>
        <p>Crea tu cuenta para preparar tu tienda online.</p>
        <div className={styles.google}>
          <b>G</b> Continuar con Google
        </div>
        <div className={styles.separator}>
          <span /> después <span />
        </div>
        <div className={styles.fieldLabel}>Nombre de tu negocio</div>
        <div className={styles.field}>Mi tienda</div>
        <div className={styles.fieldLabel}>RUC</div>
        <div className={`${styles.field} ${styles.fieldShort}`}>20XXXXXXXXX</div>
      </div>
    </div>
  );
}

/** Decorative paid-order chips that fade in and out below the shared URL. */
const SALE_CHIPS = [
  { id: '#1042', customer: 'Ana R.', amount: 'S/ 186.00' },
  { id: '#1041', customer: 'Carlos M.', amount: 'S/ 94.50' },
  { id: '#1040', customer: 'Lucía P.', amount: 'S/ 59.00' },
] as const;

const CATALOG_ITEMS = [
  { name: 'Bolso Aura', category: 'Accesorios', price: 'S/ 89', art: styles.artA },
  { name: 'Vaso Nube', category: 'Hogar', price: 'S/ 45', art: styles.artB },
  { name: 'Urban Classic', category: 'Calzado', price: 'S/ 129', art: styles.artC },
] as const;

function CatalogScene() {
  return (
    <div className={styles.scene} data-journey-scene>
      <div className={styles.appbar}>
        <span className={styles.appBrand}>
          <i className={styles.appMark}>S</i> storelite
        </span>
        <span className={styles.appLabel}>Mi tienda / Productos</span>
        <span className={styles.appAvatar}>●</span>
      </div>
      <div className={styles.workspace}>
        <div className={styles.workspaceHead}>
          <span className={styles.screenEyebrow}>CATÁLOGO</span>
          <span className={styles.addProduct}>＋ Agregar</span>
        </div>
        <h4>Tus productos</h4>
        <div className={styles.stats}>
          <span>
            <b>12</b>
            <small>Productos</small>
          </span>
          <span>
            <b>03</b>
            <small>Categorías</small>
          </span>
          <span>
            <b>Activo</b>
            <small>Catálogo</small>
          </span>
        </div>
        <div className={styles.rows}>
          {CATALOG_ITEMS.map((item) => (
            <div className={styles.row} key={item.name}>
              <i className={`${styles.rowPhoto} ${item.art}`} />
              <span>
                <b>{item.name}</b>
                <small>{item.category}</small>
              </span>
              <strong>{item.price}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlansScene() {
  return (
    <div className={styles.scene} data-journey-scene>
      <div className={styles.appbar}>
        <span className={styles.appBrand}>
          <i className={styles.appMark}>S</i> storelite
        </span>
        <span className={styles.appLabel}>Publicación / Plan</span>
        <span className={styles.appAvatar}>●</span>
      </div>
      <div className={styles.plans}>
        <span className={styles.screenEyebrow}>ELIGE LO QUE TU NEGOCIO NECESITA</span>
        <h4>Tu tienda, a tu ritmo.</h4>
        <p>La misma experiencia simple. Diferente capacidad.</p>
        <div className={styles.planCards}>
          <div className={styles.planCard}>
            <span>{LITE_PAGO.label}</span>
            <b>S/{formatSoles(LITE_PAGO.monthly)}</b>
            <small>Para empezar</small>
            <i>✓ Tienda online</i>
            <i>✓ Catálogo y pedidos</i>
          </div>
          <div className={`${styles.planCard} ${styles.planHighlighted}`}>
            <em>Más capacidad</em>
            <span>{LITE_PLUS.label}</span>
            <b>S/{formatSoles(LITE_PLUS.monthly)}</b>
            <small>Para más productos</small>
            <i>✓ Todo lo de Lite Pago</i>
            <i>✓ Mayor inventario</i>
          </div>
        </div>
      </div>
    </div>
  );
}

function StoreScene() {
  return (
    <div className={styles.scene} data-journey-scene>
      <div className={styles.browserbar}>
        <span className={styles.browserLights}>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.browserUrl}>mitienda.storelite.app</span>
        <span className={styles.browserLock}>⌑</span>
      </div>
      <div className={styles.store}>
        <div className={styles.storeNav}>
          <b>MI TIENDA</b>
          <span>Inicio&nbsp;&nbsp; Productos&nbsp;&nbsp; Contacto</span>
        </div>
        <div className={styles.storeHero}>
          <small>DESCUBRE NUESTRA TIENDA</small>
          <h4>Encuentra algo que te encante.</h4>
          <span>Productos elegidos para ti.</span>
          <b>Ver productos →</b>
        </div>
        <div className={styles.storeHead}>
          <b>Productos destacados</b>
          <small>Ver catálogo completo →</small>
        </div>
        <div className={styles.storeProducts}>
          {CATALOG_ITEMS.map((item) => (
            <div key={item.name}>
              <i className={`${styles.pubArt} ${item.art}`} />
              <b>{item.name}</b>
              <small>{item.price}.00</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function JourneySection() {
  return (
    <section className={styles.section} id="como-funciona" aria-labelledby="como-funciona-title">
      <div className={styles.container}>
        <div className={styles.head} data-motion>
          <span className={styles.eyebrow}>
            <span className={styles.dot} aria-hidden="true" /> Así de sencillo
          </span>
          <h2 className={styles.heading} id="como-funciona-title">
            De tu negocio a Internet
            <br />
            <span className={styles.gradientText}>en cuatro pasos.</span>
          </h2>
          <p className={styles.lead}>
            Acompaña el recorrido. Tu tienda va tomando forma mientras avanzas.
          </p>
        </div>

        <div className={styles.grid} data-journey>
          <div className={styles.steps} data-journey-steps aria-label="Pasos para crear tu tienda">
            <svg className={styles.railSvg} data-journey-rail aria-hidden="true">
              <defs>
                <linearGradient id="journey-rail-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#6a9dff" />
                  <stop offset="52%" stopColor="#7658ee" />
                  <stop offset="100%" stopColor="#b078ef" />
                </linearGradient>
              </defs>
              <path className={styles.track} data-journey-track fill="none" />
              <path
                className={styles.progress}
                data-journey-progress
                fill="none"
                stroke="url(#journey-rail-grad)"
              />
            </svg>
            <div className={styles.railHead} data-journey-head aria-hidden="true" />

            {STEPS.map((step, index) => (
              <article
                className={styles.step}
                key={step.title}
                data-journey-step
                data-side={index % 2 === 1 ? 'right' : 'left'}
                data-active={index === 0 ? 'true' : undefined}
                data-state={index === 0 ? 'active' : 'upcoming'}
                data-stage-label={step.stageLabel}
                data-float-title={step.floatTitle}
                data-float-copy={step.floatCopy}
                aria-current={index === 0 ? 'step' : undefined}
              >
                <span className={styles.marker} data-journey-marker>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                </span>
                <div className={styles.stepCopy}>
                  <span className={styles.kicker}>{step.kicker}</span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                  <div className={styles.meta}>
                    <span className={styles.metaCheck}>✓</span> {step.meta}
                  </div>
                  <StepMini mini={step.mini} />
                </div>
              </article>
            ))}
          </div>

          <aside className={styles.deviceColumn} aria-hidden="true">
            <div className={styles.sticky}>
              <div className={styles.stage}>
                <div className={styles.topline}>
                  <span>
                    <i className={styles.stageDot} /> VISTA DEL PROCESO
                  </span>
                  <span className={styles.count} data-journey-count>
                    PASO 01 / 04
                  </span>
                </div>

                <div className={styles.stageFooter}>
                  <span className={styles.dots}>
                    <i data-journey-dot data-active="true" />
                    <i data-journey-dot />
                    <i data-journey-dot />
                    <i data-journey-dot />
                  </span>
                  <span data-journey-label>De una cuenta a tu propia tienda.</span>
                </div>

                <div className={styles.glow} />

                <div className={styles.laptop}>
                  <div className={styles.laptopFrame}>
                    <div className={styles.laptopCamera} />
                    <div className={styles.screen}>
                      <AccountScene />
                      <CatalogScene />
                      <PlansScene />
                      <StoreScene />
                    </div>
                  </div>
                  <div className={styles.laptopBase}>
                    <span />
                  </div>
                </div>

                <div className={styles.phone}>
                  <div className={styles.phoneNotch} />
                  <div className={styles.phoneScreen}>
                    <div className={styles.phoneStatus}>
                      <span>9:41</span>
                      <span>●●● ▰</span>
                    </div>
                    <div className={styles.phoneNav}>
                      <b>MI TIENDA</b>
                      <span>☰</span>
                    </div>
                    <div className={styles.phoneHero}>
                      <small>HECHO PARA TI</small>
                      <b>Descubre algo especial.</b>
                      <span>Ver colección →</span>
                    </div>
                    <div className={styles.phoneTitle}>Favoritos</div>
                    <div className={styles.phoneProducts}>
                      <i className={styles.artA} />
                      <i className={styles.artB} />
                    </div>
                    <div className={styles.phoneBuy}>
                      <b>Explorar tienda</b>
                      <span>→</span>
                    </div>
                  </div>
                </div>

                <div className={`${styles.float} ${styles.floatLeft}`}>
                  <span className={styles.floatIcon}>✓</span>
                  <span>
                    <b data-journey-float-title>Cuenta creada</b>
                    <small data-journey-float-copy>Tu primer paso está listo</small>
                  </span>
                </div>
                <div className={`${styles.float} ${styles.floatRight}`}>
                  <span className={`${styles.floatIcon} ${styles.floatIconViolet}`}>↗</span>
                  <span>
                    <b>Diseño adaptable</b>
                    <small>Se ve bien en cada pantalla</small>
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <div className={styles.bottomNote} data-motion>
          <span className={styles.bottomIcon}>✦</span>
          <span>
            <b>Y listo.</b> Una tienda online para compartir con tus clientes, sin complicaciones.
          </span>
        </div>
      </div>
    </section>
  );
}
