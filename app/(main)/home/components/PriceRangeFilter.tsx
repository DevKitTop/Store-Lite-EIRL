'use client';

import { Icon } from '@/shared';
import { Slider } from '@/shared/components/ui/inputs/Slider';
import { type FormEvent, useEffect, useState } from 'react';
import styles from './PriceRangeFilter.module.css';

interface PriceRangeFilterProps {
  minPrice: number;
  maxPrice: number;
  currentMin: number;
  currentMax: number;
  onChange: (min: number, max: number) => void;
  currencySymbol?: string;
  className?: string;
  variant?: 'card' | 'popover' | 'embedded';
  /** Smaller header typography for narrow rails (catalog filter sidebar). */
  compact?: boolean;
}

export const PriceRangeFilter = ({
  minPrice,
  maxPrice,
  currentMin,
  currentMax,
  onChange,
  currencySymbol = 'S/',
  className = '',
  variant = 'card',
  compact = false,
}: PriceRangeFilterProps) => {
  // Local state for smooth UI typing/sliding before committing changes
  const [localMin, setLocalMin] = useState(currentMin);
  const [localMax, setLocalMax] = useState(currentMax);

  // Sync local state when props change
  useEffect(() => {
    setLocalMin((prev) => (prev === currentMin ? prev : currentMin));
    setLocalMax((prev) => (prev === currentMax ? prev : currentMax));
  }, [currentMin, currentMax]);

  const handleSliderChange = (e: FormEvent<HTMLElement>) => {
    const target = e.target as EventTarget & { valueStart?: number; valueEnd?: number };
    const valueStart = target.valueStart ?? currentMin;
    const valueEnd = target.valueEnd ?? currentMax;
    const newMin = Math.max(minPrice, valueStart);
    const newMax = Math.min(maxPrice, valueEnd);

    setLocalMin(newMin);
    setLocalMax(newMax);
    // Note: We don't call onChange here anymore, we wait for the "Filtrar" button click
  };

  const handleFilterClick = () => {
    onChange(localMin, localMax);
  };
  const hasPendingChanges = localMin !== currentMin || localMax !== currentMax;

  return (
    <div
      className={`${styles.container} ${className}`}
      data-variant={variant}
      data-compact={compact ? '' : undefined}
    >
      <div className={styles.header}>
        <span className={styles.priceLabel}>
          Desde &ensp;
          <span className={styles.priceValue}>
            {currencySymbol} {localMin}
          </span>{' '}
          &ensp; a &ensp;
          <span className={styles.priceValue}>
            {currencySymbol} {localMax}
          </span>{' '}
        </span>
        <button
          type="button"
          className={styles.filterBtn}
          onClick={handleFilterClick}
          disabled={!hasPendingChanges}
        >
          <Icon slot="icon" size={18} aria-hidden="true">
            check
          </Icon>
          <span>Aplicar</span>
        </button>
      </div>

      <div className={styles.sliderContainer}>
        <Slider
          range
          labeled
          min={minPrice}
          max={maxPrice}
          valueStart={localMin}
          valueEnd={localMax}
          valueLabelStart={`${currencySymbol} ${localMin}`}
          valueLabelEnd={`${currencySymbol} ${localMax}`}
          step={1}
          onInput={handleSliderChange}
          className={styles.slider}
        />
      </div>
    </div>
  );
};
