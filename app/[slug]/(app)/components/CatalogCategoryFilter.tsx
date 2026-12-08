'use client';

import type { ProductCategory } from '@/core/database/schema';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import styles from './CatalogCategoryFilter.module.css';

interface CatalogCategoryFilterProps {
  categories: ProductCategory[];
  selectedCategories: string[];
  onCategoryChange: (categoryId: string, checked: boolean) => void;
}

/**
 * Catalog template category filter. Categories filter is a multi-select, so the
 * trigger opens an inline dropdown where every option shows its category image
 * on the left, the name in the middle and a check on the right when active.
 * This visual only exists for the catalog template; other themes keep the
 * shared dropdown.
 */
export function CatalogCategoryFilter({
  categories,
  selectedCategories,
  onCategoryChange,
}: CatalogCategoryFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const selectedCount = selectedCategories.length;

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const categoryWord = selectedCount === 1 ? 'categoría' : 'categorías';
  const triggerLabel =
    selectedCount === 0 ? 'Todas las categorías' : `${selectedCount} ${categoryWord}`;

  return (
    <section className={styles.section} aria-label="Categorías">
      <span className={styles.title}>Categorías</span>

      <div className={styles.root} ref={rootRef}>
        <button
          type="button"
          className={styles.trigger}
          aria-expanded={isOpen}
          aria-controls={panelId}
          disabled={categories.length === 0}
          onClick={() => setIsOpen((value) => !value)}
        >
          <span className={styles.triggerLabel}>{triggerLabel}</span>
          {selectedCount > 0 ? <span className={styles.badge}>{selectedCount}</span> : null}
          <Icon size={18} aria-hidden="true">
            {isOpen ? 'expand_less' : 'expand_more'}
          </Icon>
        </button>

        {isOpen ? (
          <div id={panelId} className={styles.panel}>
            {categories.length === 0 ? (
              <span className={styles.empty}>No hay categorías</span>
            ) : (
              categories.map((category) => {
                const isSelected = selectedCategories.includes(category.id);

                return (
                  <button
                    key={category.id}
                    type="button"
                    className={styles.option}
                    data-selected={isSelected ? '' : undefined}
                    aria-pressed={isSelected}
                    onClick={() => onCategoryChange(category.id, !isSelected)}
                  >
                    <span className={styles.thumb}>
                      {category.imageUrl ? (
                        <Image
                          src={category.imageUrl}
                          alt=""
                          fill
                          sizes="32px"
                          className={styles.thumbImage}
                        />
                      ) : (
                        <span className={styles.thumbFallback} aria-hidden="true">
                          {category.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className={styles.optionLabel}>{category.name}</span>
                    {isSelected ? (
                      <span className={styles.check} aria-hidden="true">
                        <Icon size={16}>check</Icon>
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
