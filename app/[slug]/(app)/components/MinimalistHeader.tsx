'use client';

import { useCart } from '@/features/storage/context/CartContext';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import { TextField } from '@/shared/components/ui/inputs/TextField';
import type { PublicBusiness } from '@/types/business';
import Image from 'next/image';
import type { FormEvent } from 'react';
import styles from './MinimalistHeader.module.css';

interface MinimalistHeaderProps {
  business: Pick<PublicBusiness, 'name' | 'logoUrl'>;
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onProductsClick: () => void;
  onOffersClick: () => void;
}

export function MinimalistHeader({
  business,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  onProductsClick,
  onOffersClick,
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
          <button type="button" className={styles.navLink} onClick={onOffersClick}>
            Ofertas
          </button>
        </nav>

        <div className={styles.search}>
          <TextField
            variant="filled"
            type="search"
            placeholder="Buscar productos..."
            value={searchQuery}
            onInput={(event: FormEvent<HTMLElement>) => {
              const value = (event.currentTarget as HTMLElement & { value?: string }).value ?? '';
              onSearchChange(value);
              onTabChange('products');
            }}
            aria-label="Buscar productos"
            data-testid="minimalist-search"
            className={styles.searchField}
          >
            <Icon slot="leading-icon" size={18} aria-hidden="true">
              search
            </Icon>
          </TextField>
        </div>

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
    </header>
  );
}
