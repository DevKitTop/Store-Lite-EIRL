'use client';

import styles from './CustomerFloatingActions.module.css';
import { FloatingCartButton } from './FloatingCartButton';
import { ThemeToggle } from './ThemeToggle';

interface CustomerFloatingActionsProps {
  currentScheme: 'light' | 'dark';
  onToggle: () => void;
  showThemeToggle: boolean;
  showCartButton: boolean;
}

/**
 * Single fixed dock for customer controls on public storefront routes. It owns
 * the positioning; the theme and cart controls only render their icon buttons.
 */
export function CustomerFloatingActions({
  currentScheme,
  onToggle,
  showThemeToggle,
  showCartButton,
}: CustomerFloatingActionsProps) {
  if (!showThemeToggle && !showCartButton) {
    return null;
  }

  return (
    <div className={styles.dock} data-customer-floating-actions="">
      {showThemeToggle && <ThemeToggle currentScheme={currentScheme} onToggle={onToggle} />}
      {showThemeToggle && showCartButton && <span className={styles.divider} aria-hidden="true" />}
      {showCartButton && <FloatingCartButton />}
    </div>
  );
}
