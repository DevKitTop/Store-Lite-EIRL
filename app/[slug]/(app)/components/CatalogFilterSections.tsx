'use client';

import { Switch } from '@/shared/components/ui/inputs/Switch';
import { getMaterialSwitchSelected } from '@/shared/utils';
import { PriceRangeFilter } from '../../../(main)/home/components/PriceRangeFilter';
import styles from './CatalogFilterSections.module.css';

interface CatalogFilterSectionsProps {
  minPrice: number;
  maxPrice: number;
  currentMinPrice: number;
  currentMaxPrice: number;
  onPriceRangeChange: (min: number, max: number) => void;
  showDiscountedOnly: boolean;
  onDiscountToggle: (checked: boolean) => void;
}

/**
 * Remaining catalog filter rail sections: price and offers, each one titled like
 * the brand/category blocks and without the shared top bar's card chrome,
 * padding or margins. Only the catalog template uses this composition.
 */
export function CatalogFilterSections({
  minPrice,
  maxPrice,
  currentMinPrice,
  currentMaxPrice,
  onPriceRangeChange,
  showDiscountedOnly,
  onDiscountToggle,
}: CatalogFilterSectionsProps) {
  return (
    <div className={styles.filters}>
      <section className={styles.section} aria-label="Precios">
        <span className={styles.title}>Precios</span>
        <PriceRangeFilter
          minPrice={minPrice}
          maxPrice={maxPrice}
          currentMin={currentMinPrice}
          currentMax={currentMaxPrice}
          onChange={onPriceRangeChange}
          variant="embedded"
          compact
        />
      </section>

      <section className={styles.section} aria-label="Ofertas">
        <span className={styles.title}>Ofertas</span>
        <label className={styles.offerRow}>
          <span className={styles.offerLabel}>Solo ofertas</span>
          <Switch
            selected={showDiscountedOnly}
            className={styles.switch}
            onChange={(event) => onDiscountToggle(getMaterialSwitchSelected(event))}
          />
        </label>
      </section>
    </div>
  );
}
