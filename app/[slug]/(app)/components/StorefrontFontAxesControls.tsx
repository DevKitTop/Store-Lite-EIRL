'use client';

import {
  DEFAULT_MANUAL_OPTICAL_SIZE,
  STOREFRONT_FONT_AXIS_DEFINITIONS,
  createDefaultStorefrontFontAxes,
  normalizeStorefrontFontAxes,
  supportsStorefrontFontAxes,
  type StorefrontFontAxes,
  type StorefrontFontAxisKey,
  type StorefrontFontFamily,
} from '@/core/storefront';
import { Icon, Slider, Switch } from '@/shared/components/ui';
import type { FormEvent } from 'react';
import styles from './StorefrontFontAxesControls.module.css';

const AXIS_RENDER_ORDER: readonly StorefrontFontAxisKey[] = [
  'wght',
  'wdth',
  'slnt',
  'rond',
  'spac',
  'opsz',
];

const AXIS_BY_KEY = new Map(
  STOREFRONT_FONT_AXIS_DEFINITIONS.map((definition) => [definition.key, definition]),
);

interface StorefrontFontAxesControlsProps {
  fontFamily: StorefrontFontFamily;
  fontAxes: StorefrontFontAxes;
  disabled?: boolean;
  onChange: (fontAxes: StorefrontFontAxes) => void;
  idPrefix?: string;
}

function formatAxisValue(key: StorefrontFontAxisKey, axes: StorefrontFontAxes): string {
  const value = axes[key];
  if (key === 'opsz') return value === null ? 'Auto' : String(value);
  if (key === 'wdth') return `${value}%`;
  if (key === 'slnt') return `${value}°`;
  return String(value);
}

export function StorefrontFontAxesControls({
  fontFamily,
  fontAxes,
  disabled = false,
  onChange,
  idPrefix = 'storefront-font-axis',
}: StorefrontFontAxesControlsProps) {
  const normalizedAxes = normalizeStorefrontFontAxes(fontAxes);
  const fontSupportsAxes = supportsStorefrontFontAxes(fontFamily);
  const controlsDisabled = disabled || !fontSupportsAxes;
  const opticalSizeAutomatic = normalizedAxes.opsz === null;

  const updateAxis = (key: StorefrontFontAxisKey, rawValue: unknown) => {
    if (controlsDisabled) return;
    const value =
      typeof rawValue === 'number' ? rawValue : Number.parseFloat(String(rawValue ?? ''));
    if (!Number.isFinite(value)) return;
    onChange({ ...normalizedAxes, [key]: value });
  };

  const handleSliderInput = (key: StorefrontFontAxisKey, event: FormEvent<HTMLElement>) => {
    const target = event.target as EventTarget & { value?: number | string };
    updateAxis(key, target.value);
  };

  const handleOpticalSizeToggle = (event: FormEvent<HTMLElement>) => {
    if (controlsDisabled) return;
    const target = event.target as HTMLElement & { selected?: boolean; checked?: boolean };
    const selected = target.selected ?? target.checked ?? false;
    onChange({
      ...normalizedAxes,
      opsz: selected ? null : (normalizedAxes.opsz ?? DEFAULT_MANUAL_OPTICAL_SIZE),
    });
  };

  return (
    <div className={styles.root} data-disabled={controlsDisabled ? '' : undefined}>
      <div className={styles.header}>
        <span className={styles.title}>Ejes variables</span>
        <button
          type="button"
          className={styles.resetButton}
          onClick={() => onChange(createDefaultStorefrontFontAxes())}
          disabled={controlsDisabled}
        >
          <Icon size={16}>restart_alt</Icon>
          Restablecer ejes
        </button>
      </div>

      {!fontSupportsAxes && (
        <p className={styles.note} role="note">
          Los ejes variables están disponibles solo con Google Sans Flex.
        </p>
      )}

      <div className={styles.switchRow}>
        <label className={styles.switchLabel} htmlFor={`${idPrefix}-opsz-auto`}>
          Tamaño óptico automático
        </label>
        <Switch
          id={`${idPrefix}-opsz-auto`}
          selected={opticalSizeAutomatic}
          disabled={controlsDisabled}
          onInput={handleOpticalSizeToggle}
        />
      </div>

      <div className={styles.axisList}>
        {AXIS_RENDER_ORDER.map((key) => {
          const axis = AXIS_BY_KEY.get(key);
          if (!axis) return null;
          const value = normalizedAxes[key];
          const automaticOpticalSize = key === 'opsz' && opticalSizeAutomatic;
          const sliderDisabled = controlsDisabled || automaticOpticalSize;
          const sliderId = `${idPrefix}-${key}`;

          return (
            <div key={key} className={styles.axis} data-axis={key}>
              <div className={styles.axisHeader}>
                <label className={styles.axisLabel} htmlFor={sliderId}>
                  {axis.label}
                </label>
                <span className={styles.axisValue}>{formatAxisValue(key, normalizedAxes)}</span>
              </div>
              <Slider
                id={sliderId}
                className={styles.slider}
                aria-label={axis.label}
                min={axis.min}
                max={axis.max}
                step={axis.step}
                value={automaticOpticalSize ? axis.min : (value ?? axis.min)}
                disabled={sliderDisabled}
                onInput={(event) => handleSliderInput(key, event)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
