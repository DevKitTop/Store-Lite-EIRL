'use client';

import styles from './CategoryChips.module.css';

interface CategoryChipsProps {
  categories: { id: string; name: string }[];
  selectedCategoryIds: string[];
  onSelectCategory: (categoryId: string | null) => void;
}

export function CategoryChips({
  categories,
  selectedCategoryIds,
  onSelectCategory,
}: CategoryChipsProps) {
  if (categories.length === 0) return null;

  const hasSingleSelection = selectedCategoryIds.length === 1;
  const isResetActive = selectedCategoryIds.length === 0;

  return (
    <div className={styles.chips} role="group" aria-label="Categorías">
      <button
        type="button"
        className={`${styles.chip} ${isResetActive ? styles.active : ''}`}
        aria-pressed={isResetActive}
        onClick={() => onSelectCategory(null)}
      >
        Todas
      </button>
      {categories.map((category) => {
        const isActive = hasSingleSelection && selectedCategoryIds[0] === category.id;
        return (
          <button
            key={category.id}
            type="button"
            className={`${styles.chip} ${isActive ? styles.active : ''}`}
            aria-pressed={isActive}
            onClick={() => onSelectCategory(isActive ? null : category.id)}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
