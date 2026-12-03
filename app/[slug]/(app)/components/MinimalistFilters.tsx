'use client';

import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import { DropdownCheckbox } from '@/shared/components/ui/inputs/DropdownCheckbox';
import { Select, SelectOption } from '@/shared/components/ui/inputs/Select';
import { Switch } from '@/shared/components/ui/inputs/Switch';
import {
  getMaterialSelectValue,
  getMaterialSwitchSelected,
  type MaterialSelectEvent,
} from '@/shared/utils';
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

type OpenChip = 'price' | 'offers' | null;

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

  return (
    <div className={styles.filtersRoot} data-testid="minimalist-filters" ref={rootRef}>
      <div className={styles.chipsRow}>
        <DropdownCheckbox
          label="Categorías"
          options={categories.map((category) => ({ id: category.id, label: category.name }))}
          selectedIds={selectedCategories}
          onChange={onCategoryChange}
          disabled={categories.length === 0}
          emptyLabel="No hay categorías"
          compact
        />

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

        <DropdownCheckbox
          label="Marcas"
          options={brandOptions}
          selectedIds={selectedBrands}
          onChange={onBrandChange}
          disabled={brandOptions.length === 0}
          emptyLabel="No hay marcas"
          compact
        />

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

        <div className={styles.sortWrapper}>
          <Select
            label="Ordenar por"
            value={sortBy}
            outlined
            className={styles.sortSelect}
            data-testid="minimalist-sort"
            onInput={(event: MaterialSelectEvent) => {
              const value = getMaterialSelectValue(event, 'relevance');
              if (value === 'relevance' || value === 'price-asc' || value === 'price-desc') {
                onSortChange(value);
              }
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <SelectOption key={option.value} value={option.value}>
                {option.label}
              </SelectOption>
            ))}
          </Select>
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
