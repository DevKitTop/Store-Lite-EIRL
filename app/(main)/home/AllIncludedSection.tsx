import {
  BarChart3,
  Boxes,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Link2,
  MessageCircle,
  PackageCheck,
} from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';

import styles from './AllIncludedSection.module.css';

/**
 * Capability overview from the animated template (`#soluciones` board).
 *
 * Reproduces the template's eight capability cards and their mini previews as
 * a server-rendered section. Styling uses the landing tokens so it adapts to
 * both themes instead of hardcoding the template's dark palette. Motion is
 * handled by the shared `LandingMotion` reveal layer through `data-motion`.
 */

interface CardProps {
  className?: string;
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}

function Card({ className, icon, title, description, children }: CardProps) {
  return (
    <article className={`${styles.card} ${className ?? ''}`}>
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </article>
  );
}

function StockPreview() {
  return (
    <div className={styles.table}>
      <div className={styles.row} style={{ '--i': 0 } as React.CSSProperties}>
        <b>Polo básico negro</b>
        <span className={`${styles.pill} ${styles.pillRed} ${styles.stockPulse}`} data-card-stock>
          Agotado
        </span>
        <span className={styles.action}>+ Reponer</span>
      </div>
      <div className={styles.row} style={{ '--i': 1 } as React.CSSProperties}>
        <b>Zapatillas urbanas</b>
        <span className={`${styles.pill} ${styles.pillAmber}`}>Quedan 4</span>
        <span className={styles.action}>+ Reponer</span>
      </div>
      <div className={styles.row} style={{ '--i': 2 } as React.CSSProperties}>
        <b>Mochila andina</b>
        <span className={`${styles.pill} ${styles.pillOk}`}>38 en stock</span>
      </div>
    </div>
  );
}

function PaymentsPreview() {
  return (
    <div className={styles.payments}>
      <span className={styles.paymentChip}>
        <i className={styles.yapeDot} aria-hidden="true" /> Yape
      </span>
      <span className={styles.paymentChip}>
        <Image
          src="/img/plin-logo.png"
          alt=""
          width={16}
          height={16}
          className={styles.plinLogo}
          aria-hidden="true"
        />
        Plin
      </span>
      <span className={styles.paymentChip}>
        <CreditCard size={16} aria-hidden="true" /> Tarjeta
      </span>
    </div>
  );
}

function OrdersPreview() {
  return (
    <div className={styles.orders}>
      <div data-card-chip style={{ '--i': 0 } as React.CSSProperties}>
        Por pagar<b>1</b>
      </div>
      <div data-card-chip style={{ '--i': 1 } as React.CSSProperties}>
        Por preparar<b>3</b>
      </div>
      <div data-card-chip style={{ '--i': 2 } as React.CSSProperties}>
        Enviar<b>2</b>
      </div>
      <div data-card-chip style={{ '--i': 3 } as React.CSSProperties}>
        Finalizados<b>13</b>
      </div>
    </div>
  );
}

function DocumentsPreview() {
  return (
    <div className={styles.table}>
      <div className={styles.row}>
        <b>Boleta electrónica B001-000125</b>
        <span className={`${styles.pill} ${styles.pillOk}`}>Emitida</span>
      </div>
      <div className={styles.row}>
        <b>Cliente: Ana R.</b>
        <span>S/ 186.00</span>
      </div>
    </div>
  );
}

function SalesPreview() {
  return (
    <div className={styles.chart} aria-hidden="true">
      {[30, 44, 70, 38, 56, 90, 48].map((height, index) => (
        <i
          className={index === 5 ? styles.chartActive : undefined}
          data-card-bar
          key={index}
          style={{ height: `${height}%`, '--i': index } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

function ChatPreview() {
  return (
    <div className={styles.chat}>
      <div
        className={`${styles.bubble} ${styles.bubbleIn}`}
        data-card-bubble
        style={{ '--i': 0 } as React.CSSProperties}
      >
        ¿Tienen talla M?
      </div>
      <div
        className={`${styles.bubble} ${styles.bubbleOut}`}
        data-card-bubble
        style={{ '--i': 1 } as React.CSSProperties}
      >
        Sí, quedan 3. ¿Te lo separo?
      </div>
    </div>
  );
}

function ImportPreview() {
  return (
    <div className={styles.table}>
      <div className={styles.importRow}>
        <b>catalogo.xlsx</b>
        <span className={`${styles.pill} ${styles.pillOk}`}>169 listos</span>
      </div>
    </div>
  );
}

export default function AllIncludedSection() {
  return (
    <section className={styles.section} id="todo-incluido" aria-labelledby="todo-incluido-title">
      <div className={styles.container}>
        <div className={styles.head} data-motion>
          <span className={styles.eyebrow}>Todo incluido</span>
          <h2 className={styles.heading} id="todo-incluido-title">
            Lo que necesitas para vender, en un solo lugar
          </h2>
          <p className={styles.lead}>
            Sin juntar herramientas ni pagar de más: catálogo, pagos y pedidos conectados.
          </p>
        </div>

        <div className={styles.grid} data-cards-reveal>
          <Card
            className={styles.spanFour}
            icon={<Boxes size={22} />}
            title="Stock y catálogo siempre al día"
            description="Ve qué se agotó y qué está por agotarse antes de perder una venta."
          >
            <StockPreview />
          </Card>

          <Card
            className={styles.spanTwo}
            icon={<CreditCard size={22} />}
            title="Cobra con Yape, Plin y tarjeta"
            description="Pagos seguros con Culqi. El dinero llega directo a tu cuenta."
          >
            <PaymentsPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<PackageCheck size={22} />}
            title="Pedidos ordenados, paso a paso"
            description="El cliente paga, tú preparas, envías y listo. Siempre sabes qué toca hacer."
          >
            <OrdersPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<FileText size={22} />}
            title="Boleta y factura electrónica automáticas"
            description="Cada venta emite su comprobante a nombre de tu negocio y con tu RUC. Sin hacerlo a mano."
          >
            <DocumentsPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<BarChart3 size={22} />}
            title="Tus ventas, a la vista"
            description="Un dashboard con métricas para decidir con datos, no con intuición."
          >
            <SalesPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<MessageCircle size={22} />}
            title="Chat en tiempo real"
            description="Responde a tus clientes sin salir de tu panel."
          >
            <ChatPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<FileSpreadsheet size={22} />}
            title="Importa tu catálogo desde Excel"
            description="Sube cientos de productos de una sola vez."
          >
            <ImportPreview />
          </Card>

          <Card
            className={styles.spanThree}
            icon={<Link2 size={22} />}
            title="Tu link, tu marca"
            description="Subdominio gratis para tu tienda. Ponlo en tu bio y en tus estados."
          >
            <div className={styles.domain}>tunegocio.storelite.app</div>
          </Card>
        </div>
      </div>
    </section>
  );
}
