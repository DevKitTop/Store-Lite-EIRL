'use client';

import { useCart } from '@/features/storage/context/CartContext';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import type { PublicBusiness } from '@/types/business';
import Image from 'next/image';
import { ExpandableProductSearch } from '../../../(main)/home/components/ExpandableProductSearch';
import styles from './MinimalistHeader.module.css';

interface MinimalistHeaderProps {
  business: Pick<PublicBusiness, 'name' | 'logoUrl'>;
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onProductsClick: () => void;
}

export function MinimalistHeader({
  business,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  onProductsClick,
}: MinimalistHeaderProps) {
  const { totalItems, setIsCartOpen } = useCart();
  const cartLabel = totalItems > 0 ? `Abrir carrito (${totalItems} artículos)` : 'Abrir carrito';

  return (
    <header className={styles.header} data-testid="minimalist-header">
      <div className={styles.inner}>
        <a
          className={styles.brand}
          href="#products-grid"
          onClick={(event) => {
            event.preventDefault();
            onProductsClick();
          }}
        >
          {business.logoUrl ? (
            <Image
              src={business.logoUrl}
              alt={business.name}
              width={36}
              height={36}
              className={styles.logo}
            />
          ) : null}
          <span className={styles.brandName}>{business.name}</span>
        </a>

        <nav className={styles.nav} aria-label="Navegación de la tienda">
          <button
            type="button"
            className={activeTab === 'products' ? styles.navActive : styles.navLink}
            onClick={onProductsClick}
          >
            Productos
          </button>
          <button
            type="button"
            className={activeTab === 'about' ? styles.navActive : styles.navLink}
            onClick={() => onTabChange('about')}
          >
            Nosotros
          </button>
        </nav>

        <div className={styles.actions} data-testid="minimalist-header-actions">
          <ExpandableProductSearch
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSearchActivate={() => onTabChange('products')}
            inputTestId="minimalist-search"
          />

          <button
            type="button"
            className={styles.cart}
            aria-label={cartLabel}
            onClick={() => setIsCartOpen(true)}
          >
            <Icon size={22} aria-hidden="true">
              shopping_cart
            </Icon>
            {totalItems > 0 ? <span className={styles.cartCount}>{totalItems}</span> : null}
          </button>
        </div>
      </div>
    </header>
  );
}
