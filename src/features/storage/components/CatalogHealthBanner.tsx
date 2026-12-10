'use client';

import { Icon } from '@/shared/components/ui';
import { useStorage } from '../context/StorageContext';
import { catalogHealth } from '../utils/quickViews';
import { calculateInventoryStats } from '../utils/stats';

/** Three color bands from the template, expressed with existing tokens. */
function healthBand(percent: number): 'high' | 'mid' | 'low' {
  if (percent >= 85) return 'high';
  if (percent >= 60) return 'mid';
  return 'low';
}

export function CatalogHealthBanner() {
  const { allBaseProducts } = useStorage();
  const health = catalogHealth(allBaseProducts);
  const stock = calculateInventoryStats(allBaseProducts);

  const chips = [
    { label: `${health.noPhoto} sin foto` },
    { label: `${health.noDescription} sin descripción` },
    { label: `${health.priceToReview} precios por revisar` },
    { label: `${health.importCategories} categorías de importación` },
    { label: `${stock.lowStockCount} stock bajo` },
    { label: `${stock.outOfStockCount} agotados` },
    { label: `${health.noSales} sin ventas 30 d` },
  ];

  return (
    <section
      className={`catalog-health ${healthBand(health.percentReady)}`}
      aria-label="Estado del catálogo"
    >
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
