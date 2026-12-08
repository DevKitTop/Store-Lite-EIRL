'use client';

import { ExpandableProductSearch } from '../../../(main)/home/components/ExpandableProductSearch';
import { CatalogCartPill } from './CatalogCartPill';
import styles from './CatalogHeader.module.css';
import { ThemeToggle, useStorefrontThemeToggle } from './ThemeToggle';

interface CatalogHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isStaff: boolean;
}

/**
 * Catalog template navbar. Unlike the segmented filter bar it replaces, this is
 * a transparent header: the store sections sit on the left, the sliding product
 * search is centered, and the customer actions (cart and theme toggle) sit on
 * the right. The cart is customer-only; staff previews keep just the theme
 * toggle. Business social links live in the filter rail instead.
 */
export function CatalogHeader({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  isStaff,
}: CatalogHeaderProps) {
  const { currentScheme, onToggle } = useStorefrontThemeToggle();

  return (
    <header className={styles.navbar} data-testid="catalog-navbar">
      <nav className={styles.links} aria-label="Secciones de la tienda">
        <button
          type="button"
          className={`${styles.link} ${activeTab === 'products' ? styles.linkActive : ''}`}
          aria-current={activeTab === 'products' ? 'page' : undefined}
          onClick={() => onTabChange('products')}
        >
          Productos
        </button>
        <button
          type="button"
          className={`${styles.link} ${activeTab === 'about' ? styles.linkActive : ''}`}
          aria-current={activeTab === 'about' ? 'page' : undefined}
          onClick={() => onTabChange('about')}
        >
          Nosotros
        </button>
      </nav>

      <div className={styles.searchGroup}>
        <div className={styles.search}>
          <ExpandableProductSearch
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSearchActivate={() => onTabChange('products')}
            inputTestId="catalog-search"
          />
        </div>
      </div>

      <div className={styles.actions}>
        {!isStaff ? (
          <>
            <CatalogCartPill />
            <span className={styles.divider} aria-hidden="true" />
          </>
        ) : null}
        <ThemeToggle currentScheme={currentScheme} onToggle={onToggle} />
      </div>
    </header>
  );
}
