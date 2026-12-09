'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '../data-display';
import { Checkbox } from './Checkbox';
import styles from './DropdownCheckbox.module.css';

interface Option {
  id: string;
  label: string;
}

interface DropdownCheckboxProps {
  label: string;
  options: Option[];
  selectedIds: string[];
  onChange: (id: string, checked: boolean) => void;
  className?: string;
  disabled?: boolean;
  emptyLabel?: string;
  compact?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const DropdownCheckbox = ({
  label,
  options,
  selectedIds,
  onChange,
  className = '',
  disabled = false,
  emptyLabel = 'No hay opciones',
  compact = false,
  open,
  onOpenChange,
}: DropdownCheckboxProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = open ?? uncontrolledOpen;
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        if (open === undefined) setUncontrolledOpen(false);
        onOpenChange?.(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onOpenChange, open]);

  const handleToggle = () => {
    if (disabled) return;
    const nextOpen = !isOpen;
    if (open === undefined) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  return (
    <div
      className={`${styles.container} ${disabled ? styles.disabled : ''} ${className}`}
      ref={dropdownRef}
    >
      <button
        type="button"
        className={`${styles.button} ${compact ? styles.buttonCompact : ''}`}
        onClick={handleToggle}
        disabled={disabled}
        aria-disabled={disabled}
      >
        <span>{label}</span>
        {selectedIds.length > 0 && <span className={styles.badge}>{selectedIds.length}</span>}
        <Icon>{isOpen ? 'expand_less' : 'expand_more'}</Icon>
      </button>

      {isOpen && (
        <div className={styles.dropdown}>
          {options.length === 0 ? (
            <div className={styles.option}>
              <span className={styles.optionLabel}>{emptyLabel}</span>
            </div>
          ) : (
            options.map((option) => (
              <label key={option.id} className={styles.option}>
                <Checkbox
                  checked={selectedIds.includes(option.id)}
                  onChange={(e) => onChange(option.id, (e.target as HTMLInputElement).checked)}
                  // prevent click from closing the dropdown immediately if bubbling
                  onClick={(e) => e.stopPropagation()}
                />
                <span className={styles.optionLabel}>{option.label}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  );
};
