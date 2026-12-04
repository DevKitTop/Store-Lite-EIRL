'use client';

import type { ProductCategory } from '@/core/database/schema';
import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import { IconButton } from '@/shared/components/ui/buttons/IconButton';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import { Checkbox } from '@/shared/components/ui/inputs/Checkbox';
import { DropdownCheckbox } from '@/shared/components/ui/inputs/DropdownCheckbox';
import { Switch } from '@/shared/components/ui/inputs/Switch';
import { getMaterialSwitchSelected } from '@/shared/utils';
import { useState } from 'react';
import { PriceRangeFilter } from './PriceRangeFilter';
import styles from './ProductFiltersTopBar.module.css';

const BRAND_LIST_LIMIT = 5;

interface ProductFiltersTopBarProps {
  /** `bar` is the storefront top bar; `sidebar` stacks the filters vertically; `cards` renders floating filter cards. */
  variant?: 'bar' | 'sidebar' | 'cards';
  categories: ProductCategory[];
  selectedCategories: string[];
  onCategoryChange: (categoryId: string, checked: boolean) => void;

  minPrice: number;
  maxPrice: number;
  currentMinPrice: number;
  currentMaxPrice: number;
  onPriceRangeChange: (min: number, max: number) => void;

  showDiscountedOnly: boolean;
  onDiscountToggle: (checked: boolean) => void;

  brandOptions: BrandFilterOption[];
  selectedBrands: string[];
  onBrandChange: (brandId: string, checked: boolean) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

export default function ProductFiltersTopBar({
  variant = 'bar',
  categories,
  selectedCategories,
  onCategoryChange,
  minPrice,
  maxPrice,
  currentMinPrice,
  currentMaxPrice,
  onPriceRangeChange,
  showDiscountedOnly,
  onDiscountToggle,
  brandOptions = [],
  selectedBrands,
  onBrandChange,
  onClearFilters,
  hasActiveFilters,
}: ProductFiltersTopBarProps) {
  const categoryOptions = categories.map((cat) => ({ id: cat.id, label: cat.name }));

  if (variant === 'cards') {
    return (
      <CardsFilters
        minPrice={minPrice}
        maxPrice={maxPrice}
        currentMinPrice={currentMinPrice}
        currentMaxPrice={currentMaxPrice}
        onPriceRangeChange={onPriceRangeChange}
        brandOptions={brandOptions}
        selectedBrands={selectedBrands}
        onBrandChange={onBrandChange}
        showDiscountedOnly={showDiscountedOnly}
        onDiscountToggle={onDiscountToggle}
        onClearFilters={onClearFilters}
        hasActiveFilters={hasActiveFilters}
      />
    );
  }

  return (
    <div
      className={`${styles.topBar} ${variant === 'sidebar' ? styles.sidebar : ''}`}
      data-variant={variant}
    >
      <div className={styles.filterGroup}>
        <PriceRangeFilter
          minPrice={minPrice}
          maxPrice={maxPrice}
          currentMin={currentMinPrice}
          currentMax={currentMaxPrice}
          onChange={onPriceRangeChange}
          className={styles.priceRangeFullWidth}
        />
      </div>

      <div className={styles.divider} />

      <div className={styles.dropdownSection}>
        <span className={styles.filterLabel}>Filtrar por</span>
        <div className={styles.dropdownsRow}>
          <DropdownCheckbox
            label="Categorías"
            options={categoryOptions}
            selectedIds={selectedCategories}
            onChange={onCategoryChange}
            disabled={categories.length === 0}
            emptyLabel="No hay categorías"
          />

          <DropdownCheckbox
            label="Marcas"
            options={brandOptions}
            selectedIds={selectedBrands}
            onChange={onBrandChange}
            disabled={brandOptions.length === 0}
            emptyLabel="No hay marcas"
          />
        </div>
      </div>

      <div className={styles.divider} />

      <div className={styles.switchWrapper}>
        <span
          className={styles.switchLabelText}
          onClick={() => onDiscountToggle(!showDiscountedOnly)}
        >
          Solo ofertas
        </span>
        <Switch
          selected={showDiscountedOnly}
          className={styles.discountSwitch}
          onChange={(e) => onDiscountToggle(getMaterialSwitchSelected(e))}
        />
      </div>

      {hasActiveFilters && (
        <>
          <div className={styles.divider} />
          <div className={styles.clearFiltersWrapper}>
            <IconButton
              onClick={onClearFilters}
              title="Eliminar filtros"
              className={styles.clearBtn}
            >
              <Icon>close</Icon>
            </IconButton>
          </div>
        </>
      )}
    </div>
  );
}

type CardsFiltersProps = Pick<
  ProductFiltersTopBarProps,
  | 'minPrice'
  | 'maxPrice'
  | 'currentMinPrice'
  | 'currentMaxPrice'
  | 'onPriceRangeChange'
  | 'brandOptions'
  | 'selectedBrands'
  | 'onBrandChange'
  | 'showDiscountedOnly'
  | 'onDiscountToggle'
  | 'onClearFilters'
  | 'hasActiveFilters'
>;

function CardsFilters({
  minPrice,
  maxPrice,
  currentMinPrice,
  currentMaxPrice,
  onPriceRangeChange,
  brandOptions = [],
  selectedBrands,
  onBrandChange,
  showDiscountedOnly,
  onDiscountToggle,
  onClearFilters,
  hasActiveFilters,
}: CardsFiltersProps) {
  const isPriceActive = currentMinPrice !== minPrice || currentMaxPrice !== maxPrice;
  const [showAllBrands, setShowAllBrands] = useState(false);

  const collapsedBrands = brandOptions.filter(
    (brand, index) => index < BRAND_LIST_LIMIT || selectedBrands.includes(brand.id),
  );
  const hasMoreBrands = brandOptions.length > collapsedBrands.length;
  const visibleBrands = showAllBrands ? brandOptions : collapsedBrands;

  return (
    <div className={styles.cards} data-variant="cards">
      <section className={styles.filterCard} aria-label="Precio">
        <div className={styles.cardHeader}>
          <span className={styles.cardTitle}>Precio</span>
          {isPriceActive && (
            <button
              type="button"
              className={styles.cardReset}
              onClick={() => onPriceRangeChange(minPrice, maxPrice)}
            >
              Limpiar
            </button>
          )}
        </div>
        <PriceRangeFilter
          minPrice={minPrice}
          maxPrice={maxPrice}
          currentMin={currentMinPrice}
          currentMax={currentMaxPrice}
          onChange={onPriceRangeChange}
          className={styles.priceRangeFullWidth}
          variant="embedded"
        />
      </section>

      <section className={styles.filterCard} aria-label="Marcas">
        <div className={styles.cardHeader}>
          <span className={styles.cardTitle}>Marcas</span>
          {hasActiveFilters && (
            <button type="button" className={styles.cardReset} onClick={onClearFilters}>
              Limpiar filtros
            </button>
          )}
        </div>
        {brandOptions.length === 0 ? (
          <span className={styles.brandEmpty}>No hay marcas</span>
        ) : (
          <div className={styles.brandList}>
            {visibleBrands.map((brand) => (
              <label key={brand.id} className={styles.brandRow}>
                <Checkbox
                  checked={selectedBrands.includes(brand.id)}
                  onChange={(e) => onBrandChange(brand.id, (e.target as HTMLInputElement).checked)}
                />
                <span className={styles.brandLabel}>{brand.label}</span>
              </label>
            ))}
            {hasMoreBrands && (
              <button
                type="button"
                className={styles.brandMore}
                aria-expanded={showAllBrands}
                onClick={() => setShowAllBrands((value) => !value)}
              >
                {showAllBrands ? 'Mostrar menos' : 'Más marcas'}
              </button>
            )}
          </div>
        )}
      </section>

      <section className={styles.filterCard} aria-label="Ofertas">
        <div className={styles.cardHeader}>
          <span className={styles.cardTitle}>Ofertas</span>
        </div>
        <label className={styles.offerRow}>
          <span className={styles.offerLabel}>Solo ofertas</span>
          <Switch
            selected={showDiscountedOnly}
            className={styles.discountSwitch}
            onChange={(e) => onDiscountToggle(getMaterialSwitchSelected(e))}
          />
        </label>
      </section>
    </div>
  );
}
