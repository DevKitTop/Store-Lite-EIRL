'use client';

import { Icon } from '@/shared/components/ui';
import { useStorage } from '../context/StorageContext';
import { catalogHealth } from '../utils/quickViews';

export function CatalogHealthBanner() {
  const { allBaseProducts } = useStorage();
  const health = catalogHealth(allBaseProducts);

  const chips = [
    { label: `${health.noPhoto} sin foto`, visible: health.noPhoto > 0 },
    { label: `${health.noDescription} sin descripción`, visible: health.noDescription > 0 },
    { label: `${health.priceToReview} precios por revisar`, visible: health.priceToReview > 0 },
  ].filter((chip) => chip.visible);

  return (
    <section className="catalog-health" aria-label="Estado del catálogo">
      <div className="catalog-health-icon">
        <Icon>check_circle</Icon>
      </div>
      <div className="catalog-health-progress">
        <h2>Catálogo listo para vender: {health.percentReady}%</h2>
        <div
          className="catalog-progress-track"
          role="progressbar"
          aria-valuenow={health.percentReady}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${health.percentReady}%` }} />
        </div>
        <small>Los borradores no se ven en tu tienda</small>
      </div>
      <div className="catalog-health-chips">
        {chips.map((chip) => (
          <span className="catalog-health-chip" key={chip.label}>
            {chip.label}
          </span>
        ))}
      </div>
    </section>
  );
}
