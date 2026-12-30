'use client';

import { Info, X } from 'lucide-react';
import { useState } from 'react';
import styles from './ProtectedDataBanner.module.css';

export function ProtectedDataBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  return (
    <div className={styles.banner} role="status">
      <Info className={styles.icon} size={20} aria-hidden="true" />
      <span className={styles.text}>
        <strong>Datos del negocio protegidos.</strong> Como ya tienes pagos registrados, no puedes
        cambiar nombre, RUC, dirección ni URL. Sí puedes editar logo, descripción, contacto, stock y
        disponibilidad.
      </span>
      <button
        type="button"
        className={styles.closeBtn}
        aria-label="Cerrar aviso"
        onClick={() => setDismissed(true)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
