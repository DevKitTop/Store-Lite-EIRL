'use client';

import { DeleteProductDialog } from '@/features/storage/components/DeleteProductDialog';
import { CreateProductSheet } from '@/features/storage/components/createProduct/CreateProductSheet';
import type { Product } from '@/features/storage/data';
import { formatPrice } from '@/features/storage/utils/currency';
import { AlertSnackbar, Icon } from '@/shared/components/ui';
import { Button, IconButton } from '@/shared/components/ui/buttons';
import { getBusinessPath } from '@/shared/utils/url';
import { LazyCheckout } from '@app/[slug]/(app)/components/lazyCheckout';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';
import styles from './ProductItem.module.css';

export interface ProductViewData {
  id: string;
  title: string;
  stock: number;
  isAvailable: boolean;
  brand?: string | null;
  tags?: string[] | null;
  shippingInfo?: string | null;
  saleStatus?: string | null;
  secondPrice?: string | null;
  stars?: number | null;
}

interface ProductItemViewProps {
  product: ProductViewData;
  /** Card skin. `catalog` accents the title and moves the category under it; `balanced` renders a compact marketplace card; `minimal` renders a flat editorial card. */
  cardVariant?: 'default' | 'catalog' | 'balanced' | 'minimal';
  isOwner: boolean;
  isSaving: boolean;
  isToggling: boolean;
  isEditOpen: boolean;
  isDeleteOpen: boolean;
  isProductInCart: boolean;
  currentImgIndex: number;
  allImages: string[];
  mainImage: string | null;
  categoryName: string | null;
  currencySymbol: string;
  originalPrice: number | null;
  discount: number | null;
  price: number;
  storageProduct: Product;
  alert: {
    open: boolean;
    description: string;
    color: 'success' | 'error';
    icon: string;
  };
  // Props del negocio para el checkout
  businessName?: string;
  businessRuc?: string;
  businessAddress?: string;
  businessId?: string;
  businessLogoUrl?: string;
  onEditOpen: () => void;
  onDeleteOpen: () => void;
  onDeleteClose: () => void;
  onEditClose: () => void;
  onConfirmDelete: (id: string) => Promise<void>;
  onSaveProduct: (
    optimisticProduct: Product,
    payload: unknown,
    media: unknown[],
    isEdit: boolean,
  ) => Promise<void>;
  onToggleStatus: () => void;
  onImageIndexChange: (index: number) => void;
  onSavingChange: (isSaving: boolean) => void;
  onAlertClose: () => void;
  onAddToCart: () => void;
  onOpenPreview?: (index: number) => void;
  onLike: () => void;
  isLiking: boolean;
  isPaymentModalOpen: boolean;
  onPaymentModalClose: () => void;
  onBuyNow: () => void;
  hasPaymentGateway?: boolean;
  culqiPublicKey?: string;
}

export function ProductItemView({
  product,
  cardVariant = 'default',
  isOwner,
  isSaving,
  isToggling,
  isEditOpen,
  isDeleteOpen,
  isProductInCart,
  currentImgIndex,
  allImages,
  mainImage,
  categoryName,
  currencySymbol,
  originalPrice,
  discount,
  price,
  storageProduct,
  alert,
  onEditOpen,
  onDeleteOpen,
  onDeleteClose,
  onEditClose,
  onConfirmDelete,
  onSaveProduct,
  onToggleStatus,
  onImageIndexChange,
  onSavingChange,
  onAlertClose,
  onAddToCart,
  onOpenPreview,
  onLike,
  isLiking,
  isPaymentModalOpen,
  onPaymentModalClose,
  onBuyNow,
  hasPaymentGateway = true,
  culqiPublicKey,
  businessName,
  businessRuc,
  businessAddress,
  businessId,
  businessLogoUrl,
}: ProductItemViewProps) {
  const [copied, setCopied] = useState(false);
  const [lastLoadedIndex, setLastLoadedIndex] = useState(currentImgIndex);
  const isImageSwitching = lastLoadedIndex !== currentImgIndex && allImages.length > 1;
  const params = useParams();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const productUrl = slug
    ? getBusinessPath(slug, `/product/${product.id}`)
    : `/product/${product.id}`;
  const shouldUsePreview = Boolean(onOpenPreview);
  const isCatalogCard = cardVariant === 'catalog';
  const isBalancedCard = cardVariant === 'balanced';
  const isMinimalCard = cardVariant === 'minimal';
  const favoriteIcon = getFavoriteIcon(isLiking, isMinimalCard);

  const productFeatures = product.tags || [];

  let statusButtonContent = product.isAvailable ? 'Desactivar' : 'Activar';
  if (isToggling) statusButtonContent = '...';
  const statusButtonColor = product.isAvailable
    ? 'var(--md-sys-color-on-tertiary-container)'
    : 'var(--md-sys-color-error)';
  const statusButtonStyle = {
    '--md-outlined-button-outline-color': statusButtonColor,
    '--md-outlined-button-label-text-color': statusButtonColor,
    '--md-outlined-button-outline-width': '2px',
  } as React.CSSProperties;
  const buyButtonStyle = {
    '--md-outlined-button-outline-color': 'var(--md-sys-color-on-tertiary-container)',
    '--md-outlined-button-label-text-color': 'var(--md-sys-color-on-tertiary-container)',
    '--md-outlined-button-outline-width': '2px',
  } as React.CSSProperties;

  const handleShare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}${productUrl}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 800);
  };

  const handleOpenPreview = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenPreview?.(currentImgIndex);
  };

  const favoriteButtonConfig = getFavoriteButtonConfig(isMinimalCard);

  const renderImageSection = () => {
    return (
      <div className={styles.imageContainer} data-purpose="image-container">
        {/* Visual Content (Lowest Z-Index) */}
        {mainImage ? (
          <Image
            src={mainImage}
            alt={product.title}
            width={240}
            height={240}
            className={`${styles.image} ${isSaving ? styles.imageUpdating : ''}`}
            sizes="(max-width: 600px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={false}
            onLoad={() => setLastLoadedIndex(currentImgIndex)}
            onError={() => setLastLoadedIndex(currentImgIndex)}
          />
        ) : (
          <span className={styles.noImage}>
            <Icon>image_not_supported</Icon>
          </span>
        )}

        {/* Clickable Overlay Wrapper (Link or Button, fills container, mid Z-Index) */}
        {shouldUsePreview ? (
          <button
            type="button"
            className={styles.clickableOverlay}
            onClick={handleOpenPreview}
            aria-label="Ver vista previa"
          />
        ) : (
          <Link href={productUrl} className={styles.clickableOverlay} aria-label="Ver producto" />
        )}

        {/* Labels & Badges (Above Overlay) */}
        <div
          className={
            product.saleStatus === 'MAS_VENDIDO' ? styles.topSellerBadges : styles.topBadges
          }
        >
          {product.saleStatus === 'MAS_VENDIDO' && (
            <span className={styles.topSellerBadge}>MÁS VENDIDO</span>
          )}
          {product.saleStatus === 'NUEVO_PRODUCTO' && (
            <span className={styles.newArrivalBadge}>NUEVO PRODUCTO</span>
          )}
        </div>

        {/* Top Right Actions (Above Overlay) */}
        {!isOwner && (
          <div className={styles.imageActions}>
            <IconButton
              variant={favoriteButtonConfig.variant}
              aria-label="Dar like"
              className={isMinimalCard ? styles.minimalLikeButton : undefined}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onLike();
              }}
              disabled={isLiking}
              style={favoriteButtonConfig.style}
            >
              <Icon size={favoriteButtonConfig.iconSize}>{favoriteIcon}</Icon>
            </IconButton>
          </div>
        )}

        {isOwner && (
          <div className={styles.imageActions}>
            <IconButton
              variant="standard"
              className={`${styles.wishlistBtn} ${styles.editBtn}`}
              aria-label="Editar producto"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEditOpen();
              }}
              disabled={isSaving}
            >
              <Icon>edit</Icon>
            </IconButton>
            <IconButton
              variant="standard"
              className={`${styles.wishlistBtn} ${styles.deleteBtn}`}
              aria-label="Eliminar producto"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDeleteOpen();
              }}
              disabled={isSaving}
            >
              <Icon>delete</Icon>
            </IconButton>
          </div>
        )}

        {/* Navigation Zones (Above Overlay, Below Actions) */}
        {allImages.length > 1 && (
          <div className={styles.carouselNavOverlay}>
            <div
              className={styles.navZone}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const nextIdx = (currentImgIndex - 1 + allImages.length) % allImages.length;
                onImageIndexChange(nextIdx);
              }}
              aria-label="Imagen anterior"
            />
            <div
              className={styles.navZone}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const nextIdx = (currentImgIndex + 1) % allImages.length;
                onImageIndexChange(nextIdx);
              }}
              aria-label="Siguiente imagen"
            />
          </div>
        )}

        {/* Segmented Progress — uses lastLoadedIndex to stay in sync with actually displayed image */}
        {allImages.length > 1 && (
          <div className={styles.segmentedProgress}>
            {allImages.map((_, idx) => (
              <div
                key={idx}
                className={`${styles.segment} ${idx === lastLoadedIndex ? styles.segmentActive : ''} ${isImageSwitching ? styles.segmentPending : ''}`}
              />
            ))}
          </div>
        )}

        {!isOwner && isCatalogCard && (
          <button
            type="button"
            className={styles.catalogAddToCart}
            aria-label={
              isProductInCart
                ? `Quitar ${product.title} del carrito`
                : `Agregar ${product.title} al carrito`
            }
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart();
            }}
          >
            <Icon size={18}>{isProductInCart ? 'remove_shopping_cart' : 'shopping_cart'}</Icon>
            <span>{isProductInCart ? 'Quitar' : 'Agregar'}</span>
          </button>
        )}

        {/* Image switching spinner */}
        {isImageSwitching && (
          <div className={styles.imageLoaderOverlay}>
            <div className={styles.imageSpinner} />
          </div>
        )}

        {/* Saving overlay (owner only) */}
        {isSaving && (
          <div className={styles.loaderOverlay}>
            <div className={styles.spinner} />
          </div>
        )}
      </div>
    );
  };

  const renderFooterActions = () => {
    if (isOwner) {
      return (
        <Button
          className={styles.statusBtn}
          variant="outlined"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStatus();
          }}
          disabled={isToggling}
          style={statusButtonStyle}
        >
          {statusButtonContent}
        </Button>
      );
    }

    return (
      <>
        {product.stock > 0 ? (
          <Button
            className={styles.buyBtn}
            variant="outlined"
            onClick={(e) => {
              e.stopPropagation();
              onBuyNow();
            }}
            style={buyButtonStyle}
          >
            {hasPaymentGateway ? 'Comprar' : 'Contactar'}
          </Button>
        ) : (
          <Button
            className={styles.buyBtn}
            variant="filled"
            disabled
            style={
              {
                '--md-filled-button-container-color': 'var(--md-sys-color-surface-variant)',
                '--md-filled-button-label-text-color': 'var(--md-sys-color-on-surface-variant)',
              } as React.CSSProperties
            }
          >
            SIN STOCK
          </Button>
        )}
        {!isCatalogCard && !isBalancedCard && (
          <Button
            className={styles.cartBtn}
            variant="filled"
            aria-label={isProductInCart ? 'Quitar del carrito' : 'Agregar al carrito'}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart();
            }}
            style={
              {
                '--md-filled-button-container-color': isProductInCart
                  ? 'var(--md-sys-color-secondary-container)'
                  : 'var(--md-sys-color-primary)',
                '--md-filled-button-label-text-color': isProductInCart
                  ? 'var(--md-sys-color-on-secondary-container)'
                  : 'var(--md-sys-color-on-primary)',
              } as React.CSSProperties
            }
          >
            <Icon>{isProductInCart ? 'remove_shopping_cart' : 'shopping_cart'}</Icon>
          </Button>
        )}
        <button
          type="button"
          className={styles.shareBtn}
          title="Copiar enlace"
          onClick={handleShare}
        >
          <Icon suppressHydrationWarning>{copied ? 'check' : 'share'}</Icon>
        </button>
      </>
    );
  };

  const renderCardFooter = () => {
    if (isBalancedCard) {
      return (
        <BalancedCardFooter
          isOwner={isOwner}
          productTitle={product.title}
          price={price}
          originalPrice={originalPrice}
          currencySymbol={currencySymbol}
          isProductInCart={isProductInCart}
          onAddToCart={onAddToCart}
          onOpenPreview={handleOpenPreview}
          actions={renderFooterActions()}
        />
      );
    }

    if (isMinimalCard) {
      return (
        <MinimalCardFooter
          isOwner={isOwner}
          isProductInCart={isProductInCart}
          inStock={product.stock > 0}
          statusButtonContent={statusButtonContent}
          statusButtonStyle={statusButtonStyle}
          isToggling={isToggling}
          onToggleStatus={onToggleStatus}
          hasPaymentGateway={hasPaymentGateway}
          onBuyNow={onBuyNow}
          onAddToCart={onAddToCart}
        />
      );
    }

    return (
      <div className={styles.pricingFooter}>
        <div className={styles.priceContainer} onClick={handleOpenPreview}>
          <div className={styles.priceWrapper}>
            {originalPrice && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span className={styles.originalPrice}>
                  {formatPrice(originalPrice, currencySymbol)}
                </span>
                {discount && <span className={styles.discountBadge}>-{discount}%</span>}
              </div>
            )}
            <span className={styles.currentPrice}>{formatPrice(price, currencySymbol)}</span>
          </div>
        </div>

        <div className={styles.actionsRow}>{renderFooterActions()}</div>
      </div>
    );
  };

  return (
    <article
      className={styles.card}
      data-purpose="product-card"
      data-variant={cardVariant}
      suppressHydrationWarning
    >
      <div className={styles.imageLink}>{renderImageSection()}</div>

      <div className={styles.info} onClick={handleOpenPreview}>
        {!isBalancedCard && !isMinimalCard && (
          <DefaultCardHeader
            brand={product.brand}
            categoryName={categoryName}
            stars={product.stars}
            isCatalogCard={isCatalogCard}
          />
        )}

        {isMinimalCard ? (
          <MinimalCardBody
            title={product.title}
            price={price}
            currencySymbol={currencySymbol}
            categoryName={categoryName}
            stars={product.stars}
          />
        ) : (
          <>
            <h2
              className={`${styles.title} ${isCatalogCard ? styles.titleCatalog : ''} ${isBalancedCard ? styles.titleBalanced : ''}`}
              data-purpose="product-title"
            >
              {product.title}
            </h2>

            {isCatalogCard && (
              <span className={styles.categorySubtitle} data-testid="product-category-subtitle">
                {categoryName || 'General'}
              </span>
            )}
          </>
        )}

        {!isBalancedCard && !isMinimalCard && (
          <>
            <div className={styles.features}>
              {productFeatures.map((f, i) => (
                <React.Fragment key={`${f}-${i}`}>
                  <span>{f}</span>
                  {i < productFeatures.length - 1 && <div className={styles.featureDot} />}
                </React.Fragment>
              ))}
            </div>

            <div className={styles.stockInfo}>
              <div
                className={`${styles.stockDot} ${product.stock === 0 ? styles.unavailable : styles.available}`}
              />
              <span className={product.stock === 0 ? styles.unavailable : styles.available}>
                {product.stock === 0 ? 'AGOTADO' : product.isAvailable ? 'En Stock' : 'Agotado'}
              </span>
            </div>

            {product.shippingInfo && (
              <div className={styles.shippingInfo}>
                <Icon>local_shipping</Icon>
                <span>{product.shippingInfo}</span>
              </div>
            )}
          </>
        )}
      </div>

      {renderCardFooter()}

      {isOwner && (
        <>
          <DeleteProductDialog
            open={isDeleteOpen}
            product={storageProduct}
            onClose={onDeleteClose}
            onConfirm={onConfirmDelete}
          />
          <CreateProductSheet
            open={isEditOpen}
            onClose={onEditClose}
            onSave={onSaveProduct}
            initialProduct={storageProduct}
            onSavingChange={onSavingChange}
          />
        </>
      )}
      <AlertSnackbar
        open={alert.open}
        description={alert.description}
        color={alert.color}
        icon={alert.icon}
        onClose={onAlertClose}
      />
      {!isOwner && isPaymentModalOpen && businessId && (
        <LazyCheckout
          totalAmount={price}
          cartItems={[{ ...storageProduct, quantity: 1 }]}
          culqiPublicKey={culqiPublicKey}
          businessName={businessName}
          businessRuc={businessRuc}
          businessAddress={businessAddress}
          businessId={businessId}
          businessLogoUrl={businessLogoUrl}
          onSuccess={() => onPaymentModalClose()}
          onCancel={() => onPaymentModalClose()}
        />
      )}
    </article>
  );
}

interface BalancedCardFooterProps {
  isOwner: boolean;
  productTitle: string;
  price: number;
  originalPrice: number | null;
  currencySymbol: string;
  isProductInCart: boolean;
  onAddToCart: () => void;
  onOpenPreview: (event: React.MouseEvent) => void;
  actions: React.ReactNode;
}

function BalancedCardFooter({
  isOwner,
  productTitle,
  price,
  originalPrice,
  currencySymbol,
  isProductInCart,
  onAddToCart,
  onOpenPreview,
  actions,
}: BalancedCardFooterProps) {
  return (
    <div className={styles.balancedFooter}>
      <div className={styles.balancedPriceRow} onClick={onOpenPreview}>
        {originalPrice && (
          <span className={styles.balancedOriginalPrice}>
            {formatPrice(originalPrice, currencySymbol)}
          </span>
        )}
        {isOwner ? (
          <span
            className={`${styles.balancedPricePill} ${styles.balancedOwnerPrice}`}
            aria-label={`Precio ${formatPrice(price, currencySymbol)}`}
          >
            {formatPrice(price, currencySymbol)}
          </span>
        ) : (
          <button
            type="button"
            className={styles.balancedPricePill}
            aria-label={
              isProductInCart
                ? `Quitar ${productTitle} del carrito`
                : `Agregar ${productTitle} al carrito`
            }
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart();
            }}
          >
            <Icon size={14}>{isProductInCart ? 'remove_shopping_cart' : 'shopping_basket'}</Icon>
            <span>{formatPrice(price, currencySymbol)}</span>
          </button>
        )}
      </div>
      <div className={styles.actionsRow}>{actions}</div>
    </div>
  );
}

interface MinimalCardFooterProps {
  isOwner: boolean;
  isProductInCart: boolean;
  inStock: boolean;
  statusButtonContent: string;
  statusButtonStyle: React.CSSProperties;
  isToggling: boolean;
  onToggleStatus: () => void;
  hasPaymentGateway: boolean;
  onBuyNow: () => void;
  onAddToCart: () => void;
}

function MinimalCardFooter({
  isOwner,
  isProductInCart,
  inStock,
  statusButtonContent,
  statusButtonStyle,
  isToggling,
  onToggleStatus,
  hasPaymentGateway,
  onBuyNow,
  onAddToCart,
}: MinimalCardFooterProps) {
  if (isOwner) {
    return (
      <div className={styles.minimalFooter}>
        <Button
          className={styles.minimalStatusBtn}
          variant="outlined"
          disabled={isToggling}
          style={statusButtonStyle}
          onClick={(e) => {
            e.stopPropagation();
            onToggleStatus();
          }}
        >
          {statusButtonContent}
        </Button>
      </div>
    );
  }

  let buyLabel = 'SIN STOCK';
  let addToCartLabel = 'Agotado';
  if (inStock) {
    buyLabel = hasPaymentGateway ? 'Comprar' : 'Contactar';
    addToCartLabel = isProductInCart ? 'Agregado ✓' : 'Agregar';
  }

  return (
    <div className={styles.minimalFooter} data-testid="minimal-product-actions">
      <button
        type="button"
        className={styles.minimalBuyButton}
        disabled={!inStock}
        onClick={(e) => {
          e.stopPropagation();
          onBuyNow();
        }}
      >
        {buyLabel}
      </button>
      <button
        type="button"
        className={styles.minimalAddToCart}
        disabled={!inStock}
        onClick={(e) => {
          e.stopPropagation();
          onAddToCart();
        }}
      >
        {addToCartLabel}
      </button>
    </div>
  );
}

interface MinimalCardBodyProps {
  title: string;
  price: number;
  currencySymbol: string;
  categoryName?: string | null;
  stars?: number | null;
}

function MinimalCardBody({
  title,
  price,
  currencySymbol,
  categoryName,
  stars,
}: MinimalCardBodyProps) {
  return (
    <>
      <div className={styles.minimalTitleRow}>
        <h2 className={styles.minimalTitle} data-purpose="product-title">
          {title}
        </h2>
        <MinimalPrice price={price} currencySymbol={currencySymbol} />
      </div>

      <span
        className={`${styles.categorySubtitle} ${styles.minimalSubtitle}`}
        data-testid="product-category-subtitle"
      >
        {categoryName || 'General'}
      </span>

      <div className={styles.minimalRating} role="img" aria-label={`Valorado ${stars ?? 0} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => {
          const value = stars ?? 0;
          const isFull = i <= Math.floor(value);
          const isHalf = !isFull && i - 0.5 <= value;

          return (
            <Icon
              key={i}
              size={14}
              aria-hidden="true"
              className={isFull || isHalf ? styles.starFilled : styles.starEmpty}
            >
              {getStarIcon(isFull, isHalf)}
            </Icon>
          );
        })}
      </div>
    </>
  );
}

interface DefaultCardHeaderProps {
  brand?: string | null;
  categoryName?: string | null;
  stars?: number | null;
  isCatalogCard: boolean;
}

function DefaultCardHeader({ brand, categoryName, stars, isCatalogCard }: DefaultCardHeaderProps) {
  return (
    <div className={styles.headerRow}>
      {!isCatalogCard && (
        <>
          <span className={styles.category} data-testid="product-header-category">
            {brand ? `${brand.toUpperCase()} | ` : ''}
            {categoryName || 'GENERAL'}
          </span>
          <div className={styles.divider} />
        </>
      )}
      <div className={styles.rating}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Icon key={i} size={16}>
            {stars && i <= Math.round(stars) ? 'star' : 'star'}
          </Icon>
        ))}
      </div>
    </div>
  );
}

function getStarIcon(isFull: boolean, isHalf: boolean): string {
  if (isFull) {
    return 'star';
  }

  if (isHalf) {
    return 'star_half';
  }

  return 'star_border';
}

function getFavoriteIcon(isLiking: boolean, isMinimalCard: boolean): string {
  if (isLiking) {
    return 'hourglass_empty';
  }

  if (isMinimalCard) {
    return 'favorite_border';
  }

  return 'star';
}

function getFavoriteButtonConfig(isMinimalCard: boolean) {
  if (isMinimalCard) {
    return { variant: 'outlined' as const, iconSize: 18 };
  }

  return {
    variant: 'filled' as const,
    iconSize: 24,
    style: {
      '--md-icon-button-container-color': 'rgba(255, 255, 255, 0.95)',
      '--md-icon-button-icon-color': 'var(--md-sys-color-primary)',
    } as React.CSSProperties,
  };
}

function MinimalPrice({ price, currencySymbol }: { price: number; currencySymbol: string }) {
  const formatted = formatPrice(price, currencySymbol);
  let firstDigit = -1;

  for (let i = 0; i < formatted.length; i += 1) {
    const char = formatted.charAt(i);
    if (char >= '0' && char <= '9') {
      firstDigit = i;
      break;
    }
  }

  if (firstDigit < 0) {
    return <span className={styles.minimalPrice}>{formatted}</span>;
  }

  const symbol = formatted.slice(0, firstDigit).trim();
  const rest = formatted.slice(firstDigit);
  const dot = rest.lastIndexOf('.');
  const integer = dot >= 0 ? rest.slice(0, dot) : rest;
  const decimals = dot >= 0 ? rest.slice(dot + 1) : '';

  return (
    <span className={styles.minimalPrice}>
      {symbol ? <sup className={styles.minimalPriceAffix}>{symbol}</sup> : null}
      {integer}
      {decimals ? (
        <>
          .<sup className={styles.minimalPriceAffix}>{decimals}</sup>
        </>
      ) : null}
    </span>
  );
}
