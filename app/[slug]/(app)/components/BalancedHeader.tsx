'use client';

import { useCart } from '@/features/storage/context/CartContext';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import type { PublicBusiness } from '@/types/business';
import Image from 'next/image';
import { ExpandableProductSearch } from '../../../(main)/home/components/ExpandableProductSearch';
import styles from './BalancedHeader.module.css';
import { ThemeToggle, useStorefrontThemeToggle } from './ThemeToggle';

interface BalancedHeaderProps {
  business: Pick<PublicBusiness, 'name' | 'logoUrl'>;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchActivate: () => void;
}

export function BalancedHeader({
  business,
  searchQuery,
  onSearchChange,
  onSearchActivate,
}: BalancedHeaderProps) {
  const { totalItems, setIsCartOpen } = useCart();
  const { currentScheme, onToggle } = useStorefrontThemeToggle();
  const cartLabel = totalItems > 0 ? `Abrir carrito (${totalItems} artículos)` : 'Abrir carrito';

  return (
    <header className={styles.header} data-testid="balanced-header">
      <div className={styles.inner}>
        <div className={styles.brand}>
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
        </div>

        <div className={styles.searchSlot}>
          <ExpandableProductSearch
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSearchActivate={onSearchActivate}
            inputTestId="balanced-search"
          />
        </div>

        <div className={styles.actions}>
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
          <ThemeToggle currentScheme={currentScheme} onToggle={onToggle} />
        </div>
      </div>
    </header>
  );
}
