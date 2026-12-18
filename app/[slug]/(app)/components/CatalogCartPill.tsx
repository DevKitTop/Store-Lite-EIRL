'use client';

import { useCart } from '@/features/storage/context/CartContext';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import styles from './CatalogCartPill.module.css';

/**
 * Catalog template header cart: the icon alone is the control and the item
 * count floats on top of it as a badge, so the header stays light (no price or
 * inline count text).
 */
export function CatalogCartPill() {
  const { cartItems, totalItems, setIsCartOpen } = useCart();
  const isEmpty = cartItems.length === 0;
  const itemLabel = totalItems === 1 ? 'artículo' : 'artículos';

  return (
    <button
      type="button"
      className={styles.cart}
      disabled={isEmpty}
      aria-label={isEmpty ? 'Carrito vacío' : `Abrir carrito (${totalItems} ${itemLabel})`}
      onClick={() => {
        if (!isEmpty) setIsCartOpen(true);
      }}
    >
      <Icon size={22} aria-hidden="true">
        shopping_cart
      </Icon>
      {!isEmpty && (
        <span className={styles.badge} aria-hidden="true">
          {totalItems}
        </span>
      )}
    </button>
  );
}
