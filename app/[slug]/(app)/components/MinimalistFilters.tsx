'use client';

import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import { Checkbox } from '@/shared/components/ui/inputs/Checkbox';
import { Switch } from '@/shared/components/ui/inputs/Switch';
import { getMaterialSwitchSelected } from '@/shared/utils';
import type { ProductCategory } from '@/types/product';
import { useEffect, useRef, useState } from 'react';
import { PriceRangeFilter } from '../../../(main)/home/components/PriceRangeFilter';
import ProductFiltersTopBar from '../../../(main)/home/components/ProductFiltersTopBar';
import styles from './MinimalistFilters.module.css';

export type MinimalistSortOption = 'relevance' | 'price-asc' | 'price-desc';

export function sortMinimalistProducts(
  products: ProductWithRelations[],
  sortBy: MinimalistSortOption,
): ProductWithRelations[] {
  if (sortBy === 'relevance') {
    return products;
  }

  const priceOf = (product: ProductWithRelations) => Number(product.secondPrice ?? product.price);

  return [...products].sort((a, b) => {
    const diff = priceOf(a) - priceOf(b);
    return sortBy === 'price-asc' ? diff : -diff;
  });
}

interface MinimalistFiltersProps {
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
  sortBy: MinimalistSortOption;
  onSortChange: (value: MinimalistSortOption) => void;
}

type OpenChip = 'categories' | 'price' | 'brands' | 'offers' | 'sort' | null;

const SORT_OPTIONS: { value: MinimalistSortOption; label: string }[] = [
  { value: 'relevance', label: 'Relevancia' },
  { value: 'price-asc', label: 'Precio: menor a mayor' },
  { value: 'price-desc', label: 'Precio: mayor a menor' },
];

export function MinimalistFilters({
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
  brandOptions,
  selectedBrands,
  onBrandChange,
  onClearFilters,
  hasActiveFilters,
  sortBy,
  onSortChange,
}: MinimalistFiltersProps) {
  const [openChip, setOpenChip] = useState<OpenChip>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openChip) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpenChip(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenChip(null);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openChip]);

  useEffect(() => {
    if (!isDrawerOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDrawerOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen]);

  const toggleChip = (chip: Exclude<OpenChip, null>) => {
    setOpenChip((current) => (current === chip ? null : chip));
  };

  const isPriceActive = currentMinPrice !== minPrice || currentMaxPrice !== maxPrice;
  const currentSortLabel = SORT_OPTIONS.find((option) => option.value === sortBy)?.label;

  return (
    <div className={styles.filtersRoot} data-testid="minimalist-filters" ref={rootRef}>
      <div className={styles.chipsRow}>
        <div className={styles.chipWrapper}>
          <FilterChip
            label="Categorías"
            count={selectedCategories.length}
            active={selectedCategories.length > 0}
            expanded={openChip === 'categories'}
            controls="minimalist-categories-popover"
            disabled={categories.length === 0}
            onClick={() => toggleChip('categories')}
          />
          {openChip === 'categories' && (
            <div
              id="minimalist-categories-popover"
              className={styles.popover}
              role="group"
              aria-label="Categorías"
            >
              {categories.length === 0 ? (
                <span className={styles.empty}>No hay categorías</span>
              ) : (
                categories.map((category) => (
                  <label key={category.id} className={styles.optionRow}>
                    <Checkbox
                      checked={selectedCategories.includes(category.id)}
                      onChange={(event) =>
                        onCategoryChange(category.id, (event.target as HTMLInputElement).checked)
                      }
                    />
                    <span>{category.name}</span>
                  </label>
                ))
              )}
            </div>
          )}
        </div>

        <div className={styles.chipWrapper}>
          <FilterChip
            label="Precio"
            active={isPriceActive}
            expanded={openChip === 'price'}
            controls="minimalist-price-popover"
            onClick={() => toggleChip('price')}
          />
          {openChip === 'price' && (
            <div
              id="minimalist-price-popover"
              className={`${styles.popover} ${styles.pricePopover}`}
              role="group"
              aria-label="Precio"
            >
              <PriceRangeFilter
                minPrice={minPrice}
                maxPrice={maxPrice}
                currentMin={currentMinPrice}
                currentMax={currentMaxPrice}
                onChange={onPriceRangeChange}
              />
            </div>
          )}
        </div>

        <div className={styles.chipWrapper}>
          <FilterChip
            label="Marcas"
            count={selectedBrands.length}
            active={selectedBrands.length > 0}
            expanded={openChip === 'brands'}
            controls="minimalist-brands-popover"
            disabled={brandOptions.length === 0}
            onClick={() => toggleChip('brands')}
          />
          {openChip === 'brands' && (
            <div
              id="minimalist-brands-popover"
              className={styles.popover}
              role="group"
              aria-label="Marcas"
            >
              {brandOptions.length === 0 ? (
                <span className={styles.empty}>No hay marcas</span>
              ) : (
                brandOptions.map((brand) => (
                  <label key={brand.id} className={styles.optionRow}>
                    <Checkbox
                      checked={selectedBrands.includes(brand.id)}
                      onChange={(event) =>
                        onBrandChange(brand.id, (event.target as HTMLInputElement).checked)
                      }
                    />
                    <span>{brand.label}</span>
                  </label>
                ))
              )}
            </div>
          )}
        </div>

        <div className={styles.chipWrapper}>
          <FilterChip
            label="Ofertas"
            active={showDiscountedOnly}
            expanded={openChip === 'offers'}
            controls="minimalist-offers-popover"
            onClick={() => toggleChip('offers')}
          />
          {openChip === 'offers' && (
            <div
              id="minimalist-offers-popover"
              className={styles.popover}
              role="group"
              aria-label="Ofertas"
            >
              <label className={styles.optionRow}>
                <span>Solo ofertas</span>
                <Switch
                  selected={showDiscountedOnly}
                  onChange={(event) => onDiscountToggle(getMaterialSwitchSelected(event))}
                />
              </label>
            </div>
          )}
        </div>

        <button
          type="button"
          className={styles.chip}
          onClick={() => setIsDrawerOpen(true)}
          aria-label="Todos los filtros"
        >
          <span>Todos los filtros</span>
          <Icon size={16} aria-hidden="true">
            tune
          </Icon>
        </button>

        <div className={`${styles.chipWrapper} ${styles.sortWrapper}`}>
          <button
            type="button"
            className={`${styles.chip} ${styles.sortChip}`}
            onClick={() => toggleChip('sort')}
            aria-expanded={openChip === 'sort'}
            aria-controls="minimalist-sort-popover"
            aria-haspopup="true"
          >
            <span>Ordenar por{currentSortLabel ? `: ${currentSortLabel}` : ''}</span>
            <Icon size={16} aria-hidden="true">
              expand_more
            </Icon>
          </button>
          {openChip === 'sort' && (
            <div
              id="minimalist-sort-popover"
              className={`${styles.popover} ${styles.sortPopover}`}
              role="group"
              aria-label="Ordenar por"
            >
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`${styles.sortOption} ${
                    sortBy === option.value ? styles.sortOptionActive : ''
                  }`}
                  onClick={() => {
                    onSortChange(option.value);
                    setOpenChip(null);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {isDrawerOpen && (
        <>
          <button
            type="button"
            className={styles.drawerBackdrop}
            aria-label="Cerrar panel de filtros"
            onClick={() => setIsDrawerOpen(false)}
          />
          <aside
            className={styles.drawer}
            data-testid="minimalist-filters-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Todos los filtros"
          >
            <div className={styles.drawerHeader}>
              <span className={styles.drawerTitle}>Todos los filtros</span>
              <button
                type="button"
                className={styles.drawerClose}
                aria-label="Cerrar filtros"
                onClick={() => setIsDrawerOpen(false)}
              >
                <Icon aria-hidden="true">close</Icon>
              </button>
            </div>

            <ProductFiltersTopBar
              variant="sidebar"
              categories={categories}
              selectedCategories={selectedCategories}
              onCategoryChange={onCategoryChange}
              minPrice={minPrice}
              maxPrice={maxPrice}
              currentMinPrice={currentMinPrice}
              currentMaxPrice={currentMaxPrice}
              onPriceRangeChange={onPriceRangeChange}
              showDiscountedOnly={showDiscountedOnly}
              onDiscountToggle={onDiscountToggle}
              brandOptions={brandOptions}
              selectedBrands={selectedBrands}
              onBrandChange={onBrandChange}
              onClearFilters={onClearFilters}
              hasActiveFilters={hasActiveFilters}
            />

            {hasActiveFilters && (
              <button type="button" className={styles.clearAll} onClick={onClearFilters}>
                Limpiar filtros
              </button>
            )}
          </aside>
        </>
      )}
    </div>
  );
}

interface FilterChipProps {
  label: string;
  count?: number;
  active?: boolean;
  expanded: boolean;
  controls: string;
  disabled?: boolean;
  onClick: () => void;
}

function FilterChip({
  label,
  count,
  active = false,
  expanded,
  controls,
  disabled = false,
  onClick,
}: FilterChipProps) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${active ? styles.chipActive : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-haspopup="true"
    >
      <span>{label}</span>
      {count ? <span className={styles.count}>{count}</span> : null}
      <Icon size={16} aria-hidden="true">
        expand_more
      </Icon>
    </button>
  );
}
