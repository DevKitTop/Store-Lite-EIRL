'use client';

import { ExpandableProductSearch } from './components/ExpandableProductSearch';
import styles from './FilterBar.module.css';

interface FilterBarProps {
  business?: {
    name: string;
    description: string | null;
    address: string | null;
    whatsappNumber: string | null;
  };
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export default function FilterBar({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
}: FilterBarProps) {
  return (
    <div className={styles.filterBarWrapper}>
      <div className={styles.filterContainer}>
        <div className={styles.segmentedGroup}>
          <button
            className={`${styles.segmentedButton} ${activeTab === 'products' ? styles['segmentedButton--active'] : ''}`}
            onClick={() => onTabChange('products')}
          >
            Productos
          </button>

          <ExpandableProductSearch
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSearchActivate={() => onTabChange('products')}
          />

          <button
            className={`${styles.segmentedButton} ${activeTab === 'about' ? styles['segmentedButton--active'] : ''}`}
            onClick={() => onTabChange('about')}
          >
            Nosotros
          </button>
        </div>
      </div>
    </div>
  );
}
