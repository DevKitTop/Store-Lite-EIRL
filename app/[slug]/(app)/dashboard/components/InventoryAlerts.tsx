import Link from 'next/link';
import styles from './InventoryAlerts.module.css';

interface ProductBase {
  id: string;
  title: string;
}

interface LikedProduct extends ProductBase {
  stars: number;
}

interface StockProduct extends ProductBase {
  stock?: number;
}

interface InventoryAlertsProps {
  businessSlug: string;
  outOfStockCount?: number;
  lowStockCount?: number;
  outOfStock: ProductBase[];
  lowStock: StockProduct[];
  topLiked?: LikedProduct[];
}

export function InventoryAlerts({
  businessSlug,
  outOfStockCount,
  lowStockCount,
  outOfStock,
  lowStock,
}: InventoryAlertsProps) {
  const storageHref = `/${businessSlug}/storage`;
  const totalOut = outOfStockCount ?? outOfStock.length;
  const totalLow = lowStockCount ?? lowStock.length;
  const isAllGood = outOfStock.length === 0 && lowStock.length === 0;
  const restockView = totalOut > 0 ? 'out-of-stock' : 'low-stock';
  const restockListHref = `${storageHref}?quickView=${restockView}`;

  return (
    <section className={styles.card} aria-label="Productos por reponer">
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>Productos por reponer</h3>
          <small className={styles.subtitle}>Repón a tiempo para no perder ventas</small>
        </div>
        <Link href={restockListHref} className={styles.headerLink}>
          Ver lista de compra →
        </Link>
      </div>

      {isAllGood ? (
        <div className={styles.empty}>¡Todo tu inventario tiene stock suficiente!</div>
      ) : (
        <div className={styles.groups}>
          {outOfStock.length > 0 && (
            <>
              <div className={styles.subHeader}>Agotados · {totalOut}</div>
              {outOfStock.map((p) => (
                <div key={p.id} className={styles.row}>
                  <span className={styles.itemName}>{p.title}</span>
                  <span className={`${styles.pill} ${styles.pillRed}`}>Agotado</span>
                  <Link
                    href={`${storageHref}?search=${encodeURIComponent(p.title)}`}
                    className={styles.actionLink}
                  >
                    + Reponer
                  </Link>
                </div>
              ))}
            </>
          )}

          {lowStock.length > 0 && (
            <>
              <div className={styles.subHeader}>Stock bajo · {totalLow}</div>
              {lowStock.map((p) => (
                <div key={p.id} className={styles.row}>
                  <span className={styles.itemName}>{p.title}</span>
                  <span className={`${styles.pill} ${styles.pillAmber}`}>
                    Quedan {p.stock ?? 0}
                  </span>
                  <Link
                    href={`${storageHref}?search=${encodeURIComponent(p.title)}`}
                    className={styles.actionLink}
                  >
                    + Reponer
                  </Link>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}
