'use client';

import { useCart } from '@/features/storage/context/CartContext';
import { formatPrice } from '@/features/storage/utils/currency';
import { Icon } from '@/shared/components/ui/data-display/Icon';
import styles from './CatalogCartPill.module.css';

function resolveCurrencySymbol(currency: string | undefined): string {
  if (!currency) return 'S/';
  return currency === 'PEN' ? 'S/' : currency;
}

/**
 * Catalog template header cart: shows the item count and the running total so
 * the catalog home keeps the cart in the header instead of the floating dock.
 */
export function CatalogCartPill() {
  const { cartItems, totalItems, totalPrice, setIsCartOpen } = useCart();
  const isEmpty = cartItems.length === 0;
  const symbol = resolveCurrencySymbol(cartItems[0]?.currency);
  const itemLabel = totalItems === 1 ? 'artículo' : 'artículos';

  return (
    <button
      type="button"
      className={styles.pill}
      disabled={isEmpty}
      aria-label={isEmpty ? 'Carrito vacío' : `Abrir carrito (${totalItems} ${itemLabel})`}
      onClick={() => {
        if (!isEmpty) setIsCartOpen(true);
      }}
    >
      <span className={styles.icon}>
        <Icon size={21}>shopping_cart</Icon>
      </span>
      <span className={styles.count}>{totalItems}</span>
      <span className={styles.separator} aria-hidden="true">
        —
      </span>
      <span className={styles.total}>{formatPrice(totalPrice, symbol)}</span>
    </button>
  );
}
