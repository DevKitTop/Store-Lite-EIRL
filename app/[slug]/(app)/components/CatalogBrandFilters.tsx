'use client';

import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import { useState, type ReactNode } from 'react';
import styles from './CatalogBrandFilters.module.css';

/** Number of brand tiles shown before the "Ver más marcas" reveal button. */
const BRAND_TILE_LIMIT = 6;

interface CatalogBrandFiltersProps {
  brandOptions: BrandFilterOption[];
  selectedBrands: string[];
  onBrandChange: (brandId: string, checked: boolean) => void;
  /**
   * Optional control rendered on the title row (e.g. the clear-filters "X").
   * The header reserves its row height, so the title never moves when it shows.
   */
  action?: ReactNode;
}

/**
 * Catalog template brand picker. The shared "Marcas" dropdown hides the options
 * behind a menu, so the catalog rail shows them as small square tiles: six of
 * them are visible at once (plus any selected beyond the limit, so an active
 * filter never disappears) and a button reveals the rest. Clicking a tile
 * toggles it, with a check mark when active. Only the catalog template uses
 * this visual.
 */
export function CatalogBrandFilters({
  brandOptions,
  selectedBrands,
  onBrandChange,
  action,
}: CatalogBrandFiltersProps) {
  const [showAll, setShowAll] = useState(false);

  const visibleBrands = showAll
    ? brandOptions
    : brandOptions.filter(
        (brand, index) => index < BRAND_TILE_LIMIT || selectedBrands.includes(brand.id),
      );
  // The reveal control stays mounted while expanded so the user can collapse
  // the list again ("Ver menos").
  const hasMoreBrands = brandOptions.length > BRAND_TILE_LIMIT;

  return (
    <section className={styles.section} aria-label="Marcas">
      <div className={styles.header}>
        <span className={styles.title}>Marcas</span>
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
      {brandOptions.length === 0 ? (
        <span className={styles.empty}>No hay marcas</span>
      ) : (
        <>
          <div className={styles.grid}>
            {visibleBrands.map((brand) => {
              const isSelected = selectedBrands.includes(brand.id);

              return (
                <button
                  key={brand.id}
                  type="button"
                  className={styles.tile}
                  data-selected={isSelected ? '' : undefined}
                  aria-pressed={isSelected}
                  title={brand.label}
                  onClick={() => onBrandChange(brand.id, !isSelected)}
                >
                  <span className={styles.label}>{brand.label}</span>
                  {isSelected ? (
                    <span className={styles.check} aria-hidden="true">
                      <Icon size={14}>check</Icon>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {hasMoreBrands ? (
            <button
              type="button"
              className={styles.more}
              aria-expanded={showAll}
              onClick={() => setShowAll((value) => !value)}
            >
              {showAll ? 'Ver menos' : 'Ver más marcas'}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
