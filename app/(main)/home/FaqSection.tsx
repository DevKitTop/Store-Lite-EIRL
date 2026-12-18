'use client';

import { useEffect, useRef, type MouseEvent } from 'react';
import styles from './FaqSection.module.css';

/**
 * T9 — `#faq` accordion, mirroring `docs/template/store-lite-landing-v3.html`
 * lines 1096-1130. Questions are the template's; answers are corrected against
 * repo truth (B6: Google/Facebook signup, RUC at store activation, no phone
 * verification; B8: Culqi, no per-sale commissions, real annual pricing).
 * Native <details>/<summary> plus a single-open handler.
 */

const FAQS = [
  {
    question: '¿Crear una cuenta en Store Lite tiene costo?',
    answer:
      'No. Puedes crear tu cuenta gratis. Para publicar y utilizar tu tienda online necesitas elegir uno de los planes disponibles.',
  },
  {
    question: '¿Qué necesito para registrarme?',
    answer:
      'Puedes crear tu cuenta con Google o Facebook. Los datos del negocio y del RUC se completan al activar tu tienda, no al registrarte.',
  },
  {
    question: '¿Cuál es la diferencia entre Lite Pago y Lite Plus?',
    answer:
      'Ambos planes incluyen la experiencia completa de Store Lite. Lite Pago permite hasta 300 productos publicados y Lite Plus hasta 600, con mayor capacidad de inventario.',
  },
  {
    question: '¿Puedo recibir pagos online?',
    answer:
      'Sí. Conectamos tu tienda con Culqi: tus clientes pagan con tarjeta de crédito o débito y el dinero va directo a tu cuenta. No cobramos comisiones por venta.',
  },
  {
    question: '¿Hay planes anuales?',
    answer:
      'Sí. Puedes pagar tu plan por año: el precio anual equivale a 10 meses y te da acceso por 12, con IGV incluido.',
  },
  {
    question: '¿Necesito conocimientos técnicos?',
    answer:
      'No necesitas desarrollar una página web. Store Lite está pensado para que configures tu tienda y administres tus productos desde una experiencia sencilla.',
  },
] as const;

export default function FaqSection() {
  const listRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLDetailsElement>(null);

  // Open the first item on mount (the template ships it open) without making
  // `open` a controlled prop, so users can still collapse it.
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current.open = true;
    }
  }, []);

  const closeOthers = (event: MouseEvent<HTMLElement>) => {
    const current = event.currentTarget.parentElement;
    listRef.current?.querySelectorAll('details').forEach((detail) => {
      if (detail !== current && detail.open) {
        detail.open = false;
      }
    });
  };

  return (
    <section className={styles.section} id="faq" aria-labelledby="faq-title">
      <div className={styles.container}>
        <div className={styles.layout}>
          <div className={styles.sectionHead} data-motion>
            <span className={styles.eyebrow}>
              <span className={styles.dot} />
              ¿Tienes dudas?
            </span>
            <h2 className={styles.heading} id="faq-title">
              Preguntas <span className={styles.gradientText}>frecuentes.</span>
            </h2>
            <p className={styles.lead}>
              Lo importante antes de crear tu cuenta y poner tu tienda en línea.
            </p>
          </div>

          <div className={styles.list} ref={listRef}>
            {FAQS.map((faq, index) => (
              <details
                className={styles.item}
                key={faq.question}
                ref={index === 0 ? firstRef : undefined}
                data-motion
              >
                <summary className={styles.question} onClick={closeOthers}>
                  {faq.question}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <div className={styles.answer}>{faq.answer}</div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
