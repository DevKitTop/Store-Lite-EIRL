'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import type {
  StorefrontLayout,
  StorefrontSection,
  StorefrontTemplateId,
  StorefrontTheme,
} from '@/core/storefront';
import { getStorefrontPageTemplateId } from '@/core/storefront';
import { useProductFilters } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { StorageProvider, useStorage } from '@/features/storage/context/StorageContext';
import type { Product as StorageProduct } from '@/features/storage/data';
import { AnalyticsEvents } from '@/lib/analytics/taxonomy';
import { AlertSnackbar, Button } from '@/shared/components/ui';
import { getBusinessPath } from '@/shared/utils/url';
import type { PublicBusiness } from '@/types/business';
import type { ProductCategory } from '@/types/product';
import type { SaveProductMediaItem, SaveProductPayload } from '@/types/storage';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { posthog } from 'posthog-js';
import { useCallback, useState } from 'react';
import FeaturedItems from '../../(main)/home/FeaturedItems';
import Hero from '../../(main)/home/Hero';
import styles from './BusinessPageContent.module.css';
import { BalancedHeader } from './components/BalancedHeader';
import { BasicContactDialog } from './components/BasicContactDialog';
import { CustomerFloatingUi } from './components/CustomerFloatingUi';
import { LookupOrderModal } from './components/LookupOrderModal';
import { MinimalistAnnouncementBar } from './components/MinimalistAnnouncementBar';
import { MinimalistHeader } from './components/MinimalistHeader';
import ProductPreviewSheet from './components/ProductPreviewSheet';
import { StorefrontProductGridSection } from './components/StorefrontProductGridSection';
import { mapToStorageProduct } from './components/mapToStorageProduct';
import { applyStorefrontTemplate } from './settings/actions';

// StaffManagementTools reaches StorefrontEditor and PatternBrowser: a chunk
// that used to be part of every public visitor's bundle even though the tools
// render only for staff. The dynamic import keeps it out of that bundle; the
// lazy payload is 159 KB and loads only when isStaff renders the tools.
const StaffManagementTools = dynamic(
  () => import('./components/StaffManagementTools').then((mod) => mod.StaffManagementTools),
  { ssr: false, loading: () => null },
);

interface BusinessPageContentProps {
  business: PublicBusiness;
  isOwner?: boolean;
  isStaff?: boolean;
  isLoggedIn?: boolean;
  canCustomizeStorefront?: boolean;
  categories?: ProductCategory[];
  products?: ProductWithRelations[];
  hasPaymentGateway?: boolean;
  isPaymentConfigured?: boolean;
  culqiPublicKey?: string;
  chatEnabled?: boolean;
  storefrontLayout: StorefrontLayout;
  storefrontTheme?: StorefrontTheme;
  previewCardTheme?: StorefrontTheme;
  /** Seller-facing template name shown in the preview banner. */
  previewTemplateLabel?: string;
  /** Template id behind the preview; enables the "Aplicar template" action. */
  previewTemplateId?: StorefrontTemplateId;
  /** Effective template id (persisted or preview) that drives the visual layout. */
  activeTemplateId?: StorefrontTemplateId | null;
  // Props del negocio para el checkout
  businessName?: string;
  businessRuc?: string;
  businessAddress?: string;
  businessId?: string;
  /** DS 011 trust signal (same source as the complaint banner); null when flag off. */
  trustSignal?: BusinessTrustScore | null;
}

type OwnerSheetSaveArgs = [StorageProduct, SaveProductPayload, SaveProductMediaItem[], boolean];

export default function BusinessPageContent({
  business,
  isOwner = false,
  isStaff = false,
  isLoggedIn = false,
  canCustomizeStorefront = false,
  categories = [],
  products = [],
  hasPaymentGateway = true,
  isPaymentConfigured = false,
  culqiPublicKey,
  chatEnabled = false,
  storefrontLayout,
  storefrontTheme,
  previewCardTheme,
  previewTemplateLabel,
  previewTemplateId,
  activeTemplateId,
  trustSignal = null,
}: BusinessPageContentProps) {
  const mappedProducts: StorageProduct[] = products.map(mapToStorageProduct);

  const mappedCategories = categories.map((c) => ({ id: c.id, name: c.name }));

  // El staff (dueño + miembros con acceso) hereda las capacidades de gestión en el context
  return (
    <StorageProvider
      businessSlug={business.slug}
      businessId={business.id}
      initialProducts={mappedProducts}
      initialCategories={mappedCategories}
      isOwner={isStaff}
    >
      <BusinessPageContentUI
        business={business}
        isOwner={isOwner}
        isStaff={isStaff}
        isLoggedIn={isLoggedIn}
        canCustomizeStorefront={canCustomizeStorefront}
        categories={categories}
        products={products}
        hasPaymentGateway={hasPaymentGateway}
        isPaymentConfigured={isPaymentConfigured}
        culqiPublicKey={culqiPublicKey}
        chatEnabled={chatEnabled}
        storefrontLayout={storefrontLayout}
        storefrontTheme={storefrontTheme}
        previewCardTheme={previewCardTheme}
        previewTemplateLabel={previewTemplateLabel}
        previewTemplateId={previewTemplateId}
        activeTemplateId={activeTemplateId}
        trustSignal={trustSignal}
      />
    </StorageProvider>
  );
}

function BusinessPageContentUI({
  business,
  isOwner = false,
  isStaff = false,
  isLoggedIn: _isLoggedIn = false,
  canCustomizeStorefront = false,
  categories = [],
  products = [],
  hasPaymentGateway = true,
  isPaymentConfigured = false,
  culqiPublicKey,
  chatEnabled = false,
  storefrontLayout,
  storefrontTheme,
  previewCardTheme,
  previewTemplateLabel,
  previewTemplateId,
  activeTemplateId,
  trustSignal = null,
}: BusinessPageContentProps) {
  // Pagos habilitados para compra automática solo si plan+credenciales están listos.
  const paymentsEnabled = hasPaymentGateway && isPaymentConfigured;
  // Only the page composition follows this mapping; theme colors and presets
  // keep using the template id the seller selected.
  const pageTemplateId = getStorefrontPageTemplateId(activeTemplateId);

  const [activeTab, setActiveTab] = useState('products');
  const [currentPage, setCurrentPage] = useState(1);
  const [previewProduct, setPreviewProduct] = useState<ProductWithRelations | null>(null);
  const [previewSignal, setPreviewSignal] = useState(0);
  const [previewImageIndex, setPreviewImageIndex] = useState(0);
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  // Shared by the catalog and balanced templates so a filter drawer and the
  // add-product sheet can never be open on the same screen.
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [showLookupModal, setShowLookupModal] = useState(false);
  const [alert, setAlert] = useState<{
    open: boolean;
    description: string;
    color: 'success' | 'error';
    icon: string;
  }>({
    open: false,
    description: '',
    color: 'success',
    icon: 'check_circle',
  });

  const { deleteProduct, saveProductBackground } = useStorage();
  const router = useRouter();
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);
  const [applyTemplateError, setApplyTemplateError] = useState<string | null>(null);

  const {
    searchQuery,
    setSearchQuery,
    selectedCategories,
    setSelectedCategories,
    selectedBrands,
    setSelectedBrands,
    absoluteMin,
    absoluteMax,
    currentMinPrice,
    setCurrentMinPrice,
    currentMaxPrice,
    setCurrentMaxPrice,
    showDiscountedOnly,
    setShowDiscountedOnly,
    brandOptions,
    filteredProducts,
    hasActiveFilters,
    clearFilters,
  } = useProductFilters(products);

  const handleTabChange = (tab: string) => {
    setIsFiltersOpen(false);
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const scrollToProducts = () => {
    document.getElementById('products-grid')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePreviewProduct = (product: ProductWithRelations, imageIndex = 0) => {
    setIsFiltersOpen(false);
    setPreviewProduct(product);
    setPreviewImageIndex(imageIndex);
    setPreviewSignal((prev) => prev + 1);
  };

  const handleEditFromPreview = () => {
    setIsFiltersOpen(false);
    setIsEditOpen(true);
  };

  const handleCreateProduct = () => {
    setIsFiltersOpen(false);
    setIsCreateOpen(true);
  };

  const handleDeleteFromPreview = () => {
    setIsFiltersOpen(false);
    setIsDeleteOpen(true);
  };

  // One sheet per screen: opening the filter drawer closes the add-product
  // sheet, and every sheet opener closes the drawer.
  const handleFiltersOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setIsCreateOpen(false);
      }
      setIsFiltersOpen(open);
    },
    [setIsCreateOpen, setIsFiltersOpen],
  );

  const handleContactClick = () => {
    setIsFiltersOpen(false);
    setIsContactDialogOpen(true);
  };

  const handleApplyTemplate = async () => {
    if (!previewTemplateId) {
      return;
    }

    setIsApplyingTemplate(true);
    setApplyTemplateError(null);

    try {
      const result = await applyStorefrontTemplate(business.id, business.slug, previewTemplateId);
      if (!result.success) {
        setApplyTemplateError(result.error ?? 'No se pudo aplicar la plantilla.');
        return;
      }

      router.push(getBusinessPath(business.slug) || '/');
      router.refresh();
    } catch {
      setApplyTemplateError('Error inesperado al aplicar la plantilla.');
    } finally {
      setIsApplyingTemplate(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setIsDeleteOpen(false);
    try {
      const result = await deleteProduct(id);
      if (result.success) {
        router.refresh();
        setAlert({
          open: true,
          description: 'Producto eliminado correctamente',
          color: 'success',
          icon: 'check_circle',
        });
        setPreviewProduct(null);
      } else {
        setAlert({
          open: true,
          description: result.error || 'Error al eliminar',
          color: 'error',
          icon: 'error',
        });
      }
    } catch {
      setAlert({
        open: true,
        description: 'Error inesperado',
        color: 'error',
        icon: 'error',
      });
    }
  };

  const handleSaveProduct = async (...args: OwnerSheetSaveArgs) => {
    const [optimisticProduct, payload, mediaFiles, isEdit] = args;
    try {
      const initialProduct = isEdit && previewProduct ? mapToStorageProduct(previewProduct) : null;
      const result = await saveProductBackground({
        payload,
        media: mediaFiles,
        isEdit,
        initialProduct,
        optimisticProduct,
      });
      if (!result.success) {
        throw new Error(result.error || 'No se pudo guardar el producto');
      }

      setAlert({
        open: true,
        description: isEdit
          ? 'Producto actualizado correctamente'
          : 'Producto guardado correctamente',
        color: 'success',
        icon: 'check_circle',
      });

      if (!isEdit) {
        try {
          if (typeof posthog?.capture === 'function') {
            posthog.capture(AnalyticsEvents.PRODUCT_CREATED, {
              productId: optimisticProduct.id,
              businessSlug: business.slug,
            });
          }
        } catch {
          // Analytics should never block user flow
        }
      }

      setIsEditOpen(false);
      setIsCreateOpen(false);
      router.refresh();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al guardar';
      setAlert({
        open: true,
        description: errorMessage,
        color: 'error',
        icon: 'error',
      });
    }
  };

  const renderStorefrontSection = (section: StorefrontSection) => {
    if (!section.visible) {
      if (section.type !== 'product_grid') {
        return null;
      }
    }

    // The minimalist and catalog templates expose categories in their filter
    // rail, so the featured-categories block above the grid is redundant.
    if (
      section.type === 'featured_categories' &&
      (pageTemplateId === 'minimalist' || pageTemplateId === 'catalog')
    ) {
      return null;
    }

    switch (section.type) {
      case 'hero':
        return (
          <Hero
            key={section.id}
            business={business}
            isOwner={isStaff}
            canCustomizeStorefront={canCustomizeStorefront}
            templateId={pageTemplateId}
          />
        );
      case 'featured_categories': {
        const featuredCategories = (
          <FeaturedItems
            key={section.id}
            isOwner={isStaff}
            isBalancedTemplate={pageTemplateId === 'balanced'}
            categories={categories}
            selectedCategoryIds={selectedCategories}
            onCategorySelect={(categoryId) => {
              if (activeTab !== 'products') handleTabChange('products');
              setSelectedCategories(categoryId ? [categoryId] : []);

              // Scroll to products section smoothly
              const productsSection = document.getElementById('products-grid');
              if (productsSection) {
                const headerOffset = 140;
                const elementPosition = productsSection.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                window.scrollTo({
                  top: offsetPosition,
                  behavior: 'smooth',
                });
              }
            }}
          />
        );
        return pageTemplateId === 'balanced' ? (
          <div className={styles.balancedFeaturedCategories} key={section.id}>
            {featuredCategories}
          </div>
        ) : (
          featuredCategories
        );
      }
      case 'product_grid':
        return (
          <StorefrontProductGridSection
            key={section.id}
            section={section}
            templateId={pageTemplateId}
            balancedHero={balancedHero}
            catalogHero={catalogHero}
            business={business}
            categories={categories}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategories={selectedCategories}
            onSelectedCategoriesChange={setSelectedCategories}
            selectedBrands={selectedBrands}
            onSelectedBrandsChange={setSelectedBrands}
            absoluteMin={absoluteMin}
            absoluteMax={absoluteMax}
            currentMinPrice={currentMinPrice}
            onCurrentMinPriceChange={setCurrentMinPrice}
            currentMaxPrice={currentMaxPrice}
            onCurrentMaxPriceChange={setCurrentMaxPrice}
            showDiscountedOnly={showDiscountedOnly}
            onShowDiscountedOnlyChange={setShowDiscountedOnly}
            brandOptions={brandOptions}
            filteredProducts={filteredProducts}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearFilters}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            isOwner={isOwner}
            isStaff={isStaff}
            hasPaymentGateway={hasPaymentGateway}
            isPaymentConfigured={isPaymentConfigured}
            culqiPublicKey={culqiPublicKey}
            onProductPreview={handlePreviewProduct}
            onContactClick={handleContactClick}
            onCreateProduct={handleCreateProduct}
            isFiltersOpen={isFiltersOpen}
            onFiltersOpenChange={handleFiltersOpenChange}
            storefrontTheme={storefrontTheme}
            previewCardTheme={previewCardTheme}
            trustSignal={trustSignal}
            onShowLookupModal={() => setShowLookupModal(true)}
          />
        );
      default:
        return null;
    }
  };

  // The balanced template moves the hero carousel into the product grid's left
  // rail, so it is rendered there (exactly once) instead of as a full-width
  // section above the grid.
  const balancedHeroSection =
    pageTemplateId === 'balanced'
      ? storefrontLayout.sections.find((section) => section.type === 'hero')
      : undefined;
  const balancedHero = balancedHeroSection ? renderStorefrontSection(balancedHeroSection) : null;

  // The catalog template moves the hero carousel into the product grid, where
  // it fills two columns of the row after the first full product row.
  const catalogHeroSection =
    pageTemplateId === 'catalog'
      ? storefrontLayout.sections.find((section) => section.type === 'hero')
      : undefined;
  const catalogHero = catalogHeroSection ? renderStorefrontSection(catalogHeroSection) : null;

  return (
    <>
      {renderMinimalistAnnouncement(pageTemplateId, business)}
      {renderBalancedHeader({
        activeTemplateId: pageTemplateId,
        business,
        searchQuery,
        onSearchChange: setSearchQuery,
        onSearchActivate: () => handleTabChange('products'),
      })}
      {renderMinimalistHeader({
        activeTemplateId: pageTemplateId,
        business,
        activeTab,
        onTabChange: handleTabChange,
        searchQuery,
        onSearchChange: setSearchQuery,
        onProductsClick: () => {
          handleTabChange('products');
          scrollToProducts();
        },
      })}
      <div
        className={`page-container ${styles.storefrontThemeRoot}${
          pageTemplateId === 'catalog' ? ` ${styles.storefrontThemeRootCatalog}` : ''
        }`}
      >
        {previewTemplateLabel ? (
          <div className={styles.templatePreviewBanner} data-testid="storefront-template-preview">
            <span className={styles.templatePreviewLabel} role="status">
              {previewTemplateLabel}
            </span>
            {previewTemplateId ? (
              <div className={styles.templatePreviewActions}>
                <Button
                  variant="text"
                  onClick={handleApplyTemplate}
                  disabled={isApplyingTemplate}
                  aria-busy={isApplyingTemplate}
                >
                  {isApplyingTemplate ? 'Aplicando...' : 'Aplicar template'}
                </Button>
                {applyTemplateError ? (
                  <p className={styles.templatePreviewError} role="alert">
                    {applyTemplateError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {storefrontLayout.sections.map((section) =>
          (pageTemplateId === 'balanced' || pageTemplateId === 'catalog') && section.type === 'hero'
            ? null
            : renderStorefrontSection(section),
        )}
      </div>
      <ProductPreviewSheet
        slug={business.slug}
        product={previewProduct}
        openSignal={previewSignal}
        isOwner={isStaff}
        hasPaymentGateway={hasPaymentGateway}
        culqiPublicKey={culqiPublicKey}
        businessId={business.id}
        businessName={business.name}
        businessAddress={business.address ?? undefined}
        businessCity={business.city ?? undefined}
        businessLogoUrl={business.logoUrl ?? undefined}
        onEdit={handleEditFromPreview}
        onDelete={handleDeleteFromPreview}
        initialImageIndex={previewImageIndex}
      />{' '}
      {!isStaff && (
        <CustomerFloatingUi
          business={business}
          paymentsEnabled={paymentsEnabled}
          culqiPublicKey={culqiPublicKey}
          chatEnabled={chatEnabled}
          onContactClick={handleContactClick}
        />
      )}
      <BasicContactDialog
        business={business}
        isOpen={isContactDialogOpen}
        onClose={() => setIsContactDialogOpen(false)}
      />
      {isStaff && (
        <StaffManagementTools
          previewProduct={previewProduct}
          isEditOpen={isEditOpen}
          isCreateOpen={isCreateOpen}
          isDeleteOpen={isDeleteOpen}
          onSheetClose={() => {
            setIsEditOpen(false);
            setIsCreateOpen(false);
          }}
          onSave={handleSaveProduct}
          onDeleteClose={() => setIsDeleteOpen(false)}
          onDeleteConfirm={handleConfirmDelete}
        />
      )}
      {isStaff && (
        <AlertSnackbar
          open={alert.open}
          description={alert.description}
          color={alert.color}
          icon={alert.icon}
          onClose={() => setAlert((prev) => ({ ...prev, open: false }))}
        />
      )}
      <LookupOrderModal
        open={showLookupModal}
        onClose={() => setShowLookupModal(false)}
        businessSlug={business.slug}
        businessName={business.name}
      />
    </>
  );
}

function renderMinimalistAnnouncement(
  activeTemplateId: StorefrontTemplateId | null | undefined,
  business: PublicBusiness,
) {
  if (activeTemplateId !== 'minimalist') {
    return null;
  }

  return <MinimalistAnnouncementBar business={business} />;
}

interface MinimalistHeaderSlotProps {
  activeTemplateId: StorefrontTemplateId | null | undefined;
  business: PublicBusiness;
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onProductsClick: () => void;
}

function renderMinimalistHeader({
  activeTemplateId,
  business,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  onProductsClick,
}: MinimalistHeaderSlotProps) {
  if (activeTemplateId !== 'minimalist') {
    return null;
  }

  return (
    <MinimalistHeader
      business={business}
      activeTab={activeTab}
      onTabChange={onTabChange}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      onProductsClick={onProductsClick}
    />
  );
}

interface BalancedHeaderSlotProps {
  activeTemplateId: StorefrontTemplateId | null | undefined;
  business: PublicBusiness;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchActivate: () => void;
}

function renderBalancedHeader({
  activeTemplateId,
  business,
  searchQuery,
  onSearchChange,
  onSearchActivate,
}: BalancedHeaderSlotProps) {
  if (activeTemplateId !== 'balanced') {
    return null;
  }

  return (
    <BalancedHeader
      business={business}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      onSearchActivate={onSearchActivate}
    />
  );
}
