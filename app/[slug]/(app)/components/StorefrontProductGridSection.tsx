'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import type { ProductGridSection, StorefrontTemplateId, StorefrontTheme } from '@/core/storefront';
import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useOverlayPortalTarget } from '@/hooks/useOverlayPortalTarget';
import { Button, Icon } from '@/shared/components/ui';
import { Dialog } from '@/shared/components/ui/surfaces/Dialog';
import type { PublicBusiness } from '@/types/business';
import type { ProductCategory } from '@/types/product';
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import Feed from '../../../(main)/home/Feed';
import FilterBar from '../../../(main)/home/FilterBar';
import Pagination from '../../../(main)/home/Pagination';
import ProductFiltersTopBar from '../../../(main)/home/components/ProductFiltersTopBar';
import { formatStoreType, StorefrontAboutSection } from '../StorefrontAboutSection';
import { CatalogBrandFilters } from './CatalogBrandFilters';
import { CatalogCategoryFilter } from './CatalogCategoryFilter';
import { CatalogFilterSections } from './CatalogFilterSections';
import { CatalogHeader } from './CatalogHeader';
import { CatalogSocialLinks } from './CatalogSocialLinks';
import { HiddenCatalogNotice } from './HiddenCatalogNotice';
import {
  MinimalistFilters,
  sortMinimalistProducts,
  type MinimalistSortOption,
} from './MinimalistFilters';
import { StorefrontNoticeBar } from './StorefrontNoticeBar';
import { StorefrontOwnerActions } from './StorefrontOwnerActions';
import styles from './StorefrontProductGridSection.module.css';

const PAGE_SIZE = 12;

function resolveFiltersVariant(
  templateId: StorefrontTemplateId | null | undefined,
): 'bar' | 'sidebar' | 'cards' {
  if (templateId === 'catalog') return 'sidebar';
  if (templateId === 'balanced') return 'cards';
  return 'bar';
}

function resolvePageSize(templateId: StorefrontTemplateId | null | undefined): number {
  return templateId === 'catalog' ? 10 : PAGE_SIZE;
}

function resolveVisibleProducts(
  products: ProductWithRelations[],
  isMinimalistLayout: boolean,
  sort: MinimalistSortOption,
): ProductWithRelations[] {
  return isMinimalistLayout ? sortMinimalistProducts(products, sort) : products;
}

function resolveFeedCardVariant(
  templateId: StorefrontTemplateId | null | undefined,
): 'default' | 'catalog' | 'balanced' | 'minimal' {
  switch (templateId) {
    case 'catalog':
      return 'catalog';
    case 'balanced':
      return 'balanced';
    case 'minimalist':
      return 'minimal';
    default:
      return 'default';
  }
}

export interface StorefrontProductGridSectionProps {
  section: ProductGridSection;
  /** Effective storefront template id (persisted or seller preview). */
  templateId?: StorefrontTemplateId | null;
  /** Hero carousel rendered in the balanced template's left rail. */
  balancedHero?: ReactNode;
  /** Hero carousel rendered inside the catalog template's product grid. */
  catalogHero?: ReactNode;
  business: PublicBusiness;
  categories: ProductCategory[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategories: string[];
  onSelectedCategoriesChange: Dispatch<SetStateAction<string[]>>;
  selectedBrands: string[];
  onSelectedBrandsChange: Dispatch<SetStateAction<string[]>>;
  absoluteMin: number;
  absoluteMax: number;
  currentMinPrice: number;
  onCurrentMinPriceChange: Dispatch<SetStateAction<number>>;
  currentMaxPrice: number;
  onCurrentMaxPriceChange: Dispatch<SetStateAction<number>>;
  showDiscountedOnly: boolean;
  onShowDiscountedOnlyChange: Dispatch<SetStateAction<boolean>>;
  brandOptions: BrandFilterOption[];
  filteredProducts: ProductWithRelations[];
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  currentPage: number;
  onPageChange: (page: number) => void;
  isOwner: boolean;
  isStaff: boolean;
  hasPaymentGateway: boolean;
  isPaymentConfigured: boolean;
  culqiPublicKey?: string;
  onProductPreview: (product: ProductWithRelations, initialIndex?: number) => void;
  onContactClick: () => void;
  onCreateProduct: () => void;
  /** Filter drawer state, owned by the page so only one sheet is open. */
  isFiltersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
  storefrontTheme?: StorefrontTheme;
  previewCardTheme?: StorefrontTheme;
  trustSignal?: BusinessTrustScore | null;
  onShowLookupModal: () => void;
}

export function StorefrontProductGridSection({
  section,
  templateId,
  balancedHero,
  catalogHero,
  business,
  categories,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  selectedCategories,
  onSelectedCategoriesChange,
  selectedBrands,
  onSelectedBrandsChange,
  absoluteMin,
  absoluteMax,
  currentMinPrice,
  onCurrentMinPriceChange,
  currentMaxPrice,
  onCurrentMaxPriceChange,
  showDiscountedOnly,
  onShowDiscountedOnlyChange,
  brandOptions,
  filteredProducts,
  hasActiveFilters,
  onClearFilters,
  currentPage,
  onPageChange,
  isOwner,
  isStaff,
  hasPaymentGateway,
  isPaymentConfigured,
  culqiPublicKey,
  onProductPreview,
  onContactClick,
  onCreateProduct,
  isFiltersOpen,
  onFiltersOpenChange,
  storefrontTheme,
  previewCardTheme,
  trustSignal = null,
  onShowLookupModal,
}: StorefrontProductGridSectionProps) {
  const isGridVisible = section.visible;
  const isCatalogLayout = templateId === 'catalog';
  const isBalancedLayout = templateId === 'balanced';
  const isMinimalistLayout = templateId === 'minimalist';
  const [minimalistSort, setMinimalistSort] = useState<MinimalistSortOption>('relevance');

  const visibleProducts = resolveVisibleProducts(
    filteredProducts,
    isMinimalistLayout,
    minimalistSort,
  );
  const pageSize = resolvePageSize(templateId);
  const totalPages = Math.ceil(visibleProducts.length / pageSize);
  const start = (currentPage - 1) * pageSize;
  const paginatedProducts = visibleProducts.slice(start, start + pageSize);

  const filtersVariant = resolveFiltersVariant(templateId);
  const feedCardVariant = resolveFeedCardVariant(templateId);

  const filterBar = (
    <FilterBar
      business={business}
      activeTab={activeTab}
      onTabChange={onTabChange}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
    />
  );

  // The catalog template replaces the segmented filter bar with a transparent
  // navbar that also owns the store sections, socials and customer actions.
  const catalogHeader = (
    <CatalogHeader
      activeTab={activeTab}
      onTabChange={onTabChange}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      isStaff={isStaff}
    />
  );

  const finishFilterChange = () => {
    onPageChange(1);
    if (isCatalogLayout && activeTab === 'about') onTabChange('products');
  };

  const handleCategoryChange = (id: string, checked: boolean) => {
    onSelectedCategoriesChange((prev) => (checked ? [...prev, id] : prev.filter((c) => c !== id)));
    finishFilterChange();
  };

  const handlePriceRangeChange = (min: number, max: number) => {
    onCurrentMinPriceChange(min);
    onCurrentMaxPriceChange(max);
    finishFilterChange();
  };

  const handleDiscountToggle = (checked: boolean) => {
    onShowDiscountedOnlyChange(checked);
    finishFilterChange();
  };

  const handleBrandChange = (brand: string, checked: boolean) => {
    onSelectedBrandsChange((prev) =>
      checked ? [...prev, brand] : prev.filter((b) => b !== brand),
    );
    finishFilterChange();
  };

  const handleClearFilters = () => {
    onClearFilters();
    onPageChange(1);
  };

  // The catalog rail shows brands as square tiles right under the business name,
  // so it does not reuse the shared "Marcas" dropdown of the other templates.
  // The clear-filters "X" lives in the Marcas header row (the rail's first
  // section) instead of the shared top bar.
  const clearFiltersButton = hasActiveFilters ? (
    <button
      type="button"
      className={styles.catalogClearFilters}
      aria-label="Limpiar filtros"
      title="Limpiar filtros"
      onClick={handleClearFilters}
    >
      <Icon size={16}>close</Icon>
    </button>
  ) : null;

  const catalogBrands = isCatalogLayout ? (
    <CatalogBrandFilters
      brandOptions={brandOptions}
      selectedBrands={selectedBrands}
      onBrandChange={handleBrandChange}
      action={clearFiltersButton}
    />
  ) : null;

  // Catalog categories get their own dropdown with the category image next to
  // each option, also replacing the shared sidebar dropdown below them.
  const catalogCategories = isCatalogLayout ? (
    <CatalogCategoryFilter
      categories={categories}
      selectedCategories={selectedCategories}
      onCategoryChange={handleCategoryChange}
    />
  ) : null;

  let filtersTopBar: ReactNode;

  if (isMinimalistLayout) {
    filtersTopBar = (
      <MinimalistFilters
        categories={categories}
        selectedCategories={selectedCategories}
        onCategoryChange={handleCategoryChange}
        minPrice={absoluteMin}
        maxPrice={absoluteMax}
        currentMinPrice={currentMinPrice}
        currentMaxPrice={currentMaxPrice}
        onPriceRangeChange={handlePriceRangeChange}
        showDiscountedOnly={showDiscountedOnly}
        onDiscountToggle={handleDiscountToggle}
        brandOptions={brandOptions}
        selectedBrands={selectedBrands}
        onBrandChange={handleBrandChange}
        onClearFilters={handleClearFilters}
        hasActiveFilters={hasActiveFilters}
        sortBy={minimalistSort}
        onSortChange={(value) => {
          setMinimalistSort(value);
          onPageChange(1);
        }}
      />
    );
  } else if (isCatalogLayout) {
    filtersTopBar = (
      <CatalogFilterSections
        minPrice={absoluteMin}
        maxPrice={absoluteMax}
        currentMinPrice={currentMinPrice}
        currentMaxPrice={currentMaxPrice}
        onPriceRangeChange={handlePriceRangeChange}
        showDiscountedOnly={showDiscountedOnly}
        onDiscountToggle={handleDiscountToggle}
      />
    );
  } else {
    filtersTopBar = (
      <ProductFiltersTopBar
        categories={categories}
        selectedCategories={selectedCategories}
        onCategoryChange={handleCategoryChange}
        minPrice={absoluteMin}
        maxPrice={absoluteMax}
        currentMinPrice={currentMinPrice}
        currentMaxPrice={currentMaxPrice}
        onPriceRangeChange={handlePriceRangeChange}
        showDiscountedOnly={showDiscountedOnly}
        onDiscountToggle={handleDiscountToggle}
        onClearFilters={handleClearFilters}
        hasActiveFilters={hasActiveFilters}
        selectedBrands={selectedBrands}
        onBrandChange={handleBrandChange}
        brandOptions={brandOptions}
        variant={filtersVariant}
      />
    );
  }

  const noticeBar = (
    <StorefrontNoticeBar
      isOwner={isStaff}
      business={business}
      hasPaymentGateway={hasPaymentGateway}
      isPaymentConfigured={isPaymentConfigured}
    />
  );

  const ownerActions = (
    <StorefrontOwnerActions
      isOwner={isStaff}
      onCreateProduct={onCreateProduct}
      onShowLookupModal={onShowLookupModal}
    />
  );

  const desktopColumns = section.config.columns.desktop ?? 4;
  // The catalog hero sits on the right edge of the row after the first full
  // row: four desktop columns means two leading products, then a 2-column slot.
  const catalogHeroAfter = desktopColumns + Math.max(0, desktopColumns - 2);

  const productFeed = (
    <Feed
      products={paginatedProducts}
      isOwner={isStaff}
      onProductPreview={onProductPreview}
      hasPaymentGateway={hasPaymentGateway}
      isPaymentConfigured={isPaymentConfigured}
      culqiPublicKey={culqiPublicKey}
      onContactClick={onContactClick}
      gridConfig={section.config}
      cardVariant={feedCardVariant}
      gridSlot={
        isCatalogLayout && catalogHero && currentPage === 1 ? (
          <div className={styles.catalogHeroSlot} data-testid="catalog-hero-slot">
            {catalogHero}
          </div>
        ) : undefined
      }
      gridSlotAfter={catalogHeroAfter}
      businessName={business.name}
      businessRuc={business.taxId ?? undefined}
      businessAddress={business.address ?? undefined}
      businessId={business.id}
      businessLogoUrl={business.logoUrl ?? undefined}
    />
  );

  const pagination = (
    <Pagination totalPages={totalPages} currentPage={currentPage} onPageChange={onPageChange} />
  );

  const hiddenCatalogNotice = (
    <HiddenCatalogNotice isOwner={isStaff} onCreateProduct={onCreateProduct} />
  );

  const aboutSection = (
    <StorefrontAboutSection
      business={business}
      storefrontTheme={storefrontTheme}
      previewCardTheme={previewCardTheme}
      isOwner={isOwner}
      trustSignal={trustSignal}
    />
  );

  if (isCatalogLayout) {
    return (
      <CatalogTemplate
        business={business}
        activeTab={activeTab}
        isGridVisible={isGridVisible}
        header={catalogHeader}
        brandsSection={catalogBrands}
        categoriesSection={catalogCategories}
        filtersTopBar={filtersTopBar}
        noticeBar={noticeBar}
        ownerActions={ownerActions}
        productFeed={productFeed}
        pagination={pagination}
        hiddenCatalogNotice={hiddenCatalogNotice}
        aboutSection={aboutSection}
        isFiltersOpen={isFiltersOpen}
        onFiltersOpenChange={onFiltersOpenChange}
      />
    );
  }

  if (isBalancedLayout) {
    return (
      <BalancedTemplate
        business={business}
        balancedHero={balancedHero}
        activeTab={activeTab}
        isGridVisible={isGridVisible}
        noticeBar={noticeBar}
        filtersTopBar={filtersTopBar}
        ownerActions={ownerActions}
        productFeed={productFeed}
        pagination={pagination}
        hiddenCatalogNotice={hiddenCatalogNotice}
        aboutSection={aboutSection}
        isFiltersOpen={isFiltersOpen}
        onFiltersOpenChange={onFiltersOpenChange}
      />
    );
  }

  if (isMinimalistLayout) {
    return (
      <MinimalistTemplate
        activeTab={activeTab}
        isGridVisible={isGridVisible}
        noticeBar={noticeBar}
        filtersTopBar={filtersTopBar}
        ownerActions={ownerActions}
        productFeed={productFeed}
        pagination={pagination}
        hiddenCatalogNotice={hiddenCatalogNotice}
        aboutSection={aboutSection}
      />
    );
  }

  return (
    <>
      {filterBar}

      {activeTab === 'products' && (
        <div className={styles.productsStack}>
          {noticeBar}
          {isGridVisible ? (
            <>
              {filtersTopBar}
              {ownerActions}
              {productFeed}
              {pagination}
            </>
          ) : (
            hiddenCatalogNotice
          )}
        </div>
      )}

      {activeTab === 'about' && aboutSection}
    </>
  );
}

interface CatalogTemplateProps {
  business: PublicBusiness;
  activeTab: string;
  isGridVisible: boolean;
  header: ReactNode;
  /** Square brand tiles shown right below the business name (catalog only). */
  brandsSection?: ReactNode;
  /** Category dropdown with image previews shown below the brand tiles. */
  categoriesSection?: ReactNode;
  filtersTopBar: ReactNode;
  noticeBar: ReactNode;
  ownerActions: ReactNode;
  productFeed: ReactNode;
  pagination: ReactNode;
  hiddenCatalogNotice: ReactNode;
  aboutSection: ReactNode;
  isFiltersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
}

function CatalogTemplate({
  business,
  activeTab,
  isGridVisible,
  header,
  brandsSection,
  categoriesSection,
  filtersTopBar,
  noticeBar,
  ownerActions,
  productFeed,
  pagination,
  hiddenCatalogNotice,
  aboutSection,
  isFiltersOpen,
  onFiltersOpenChange,
}: CatalogTemplateProps) {
  const hasCatalogFilters = isGridVisible;
  const isMobileViewport = useMediaQuery('(max-width: 900px)');
  const portalTarget = useOverlayPortalTarget(isMobileViewport);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFiltersOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen, onFiltersOpenChange]);

  useEffect(() => {
    if (!hasCatalogFilters && isFiltersOpen) onFiltersOpenChange(false);
  }, [hasCatalogFilters, isFiltersOpen, onFiltersOpenChange]);

  const productsContent = (
    <div className={styles.productsStack}>
      {noticeBar}
      {isGridVisible ? (
        <>
          {productFeed}
          {pagination}
        </>
      ) : (
        hiddenCatalogNotice
      )}
    </div>
  );

  const drawerContent = (
    <>
      <div className={styles.catalogBrand}>
        <span className={styles.catalogBrandName}>{business.name}</span>
        <button
          type="button"
          className={styles.catalogDrawerClose}
          aria-label="Cerrar filtros"
          onClick={() => onFiltersOpenChange(false)}
        >
          <Icon size={20}>close</Icon>
        </button>
      </div>
      {isGridVisible ? (
        <>
          {brandsSection}
          {categoriesSection}
          {filtersTopBar}
        </>
      ) : null}
    </>
  );

  // Business social links sit at the end of the rail, just above the divider
  // that separates the owner/customer action button (they used to be in the
  // navbar).
  const socialsSection = <CatalogSocialLinks business={business} />;

  // The mobile drawer is portaled outside the storefront's isolated stacking
  // context so it can paint above the storefront header and the app sidebar.
  const useMobileDrawer = isMobileViewport && portalTarget !== null;
  const mobileDrawer =
    useMobileDrawer && portalTarget
      ? createPortal(
          <>
            {isFiltersOpen && (
              <button
                type="button"
                className={styles.catalogMobileDrawerBackdrop}
                aria-label="Cerrar filtros"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => onFiltersOpenChange(false)}
              />
            )}
            <aside
              className={styles.catalogMobileSidebar}
              data-open={isFiltersOpen}
              data-testid="catalog-mobile-drawer"
              id="catalog-filters"
            >
              <div className={styles.catalogSidebarScroll}>{drawerContent}</div>
              {socialsSection}
              <div className={styles.catalogSidebarFooter}>{ownerActions}</div>
            </aside>
          </>,
          portalTarget,
        )
      : null;

  return (
    <div className={styles.catalogLayout} data-testid="catalog-layout">
      {useMobileDrawer ? null : (
        <aside className={styles.catalogSidebar} data-open={isFiltersOpen} id="catalog-filters">
          <div className={styles.catalogSidebarScroll}>{drawerContent}</div>
          {socialsSection}
          <div className={styles.catalogSidebarFooter}>{ownerActions}</div>
        </aside>
      )}
      <div className={styles.catalogMain}>
        <div className={styles.catalogHeader}>
          <div className={styles.catalogHeaderMain}>{header}</div>
          {hasCatalogFilters && (
            <button
              type="button"
              className={styles.catalogFiltersButton}
              aria-label="Abrir filtros"
              aria-expanded={isFiltersOpen}
              aria-controls="catalog-filters"
              onClick={() => onFiltersOpenChange(true)}
            >
              Filtros
            </button>
          )}
        </div>
        {activeTab === 'products' && productsContent}
        {activeTab === 'about' && aboutSection}
      </div>
      {mobileDrawer}
    </div>
  );
}

interface BalancedTemplateProps {
  business: PublicBusiness;
  balancedHero: ReactNode;
  activeTab: string;
  isGridVisible: boolean;
  noticeBar: ReactNode;
  filtersTopBar: ReactNode;
  ownerActions: ReactNode;
  productFeed: ReactNode;
  pagination: ReactNode;
  hiddenCatalogNotice: ReactNode;
  aboutSection: ReactNode;
  isFiltersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
}

const BUSINESS_DESCRIPTION_PREVIEW_MAX_LENGTH = 80;

function getBusinessDescriptionPreview(description: string | null | undefined) {
  const trimmedDescription = description?.trim();
  if (!trimmedDescription) return null;
  if (trimmedDescription.length <= BUSINESS_DESCRIPTION_PREVIEW_MAX_LENGTH) {
    return trimmedDescription;
  }
  return `${trimmedDescription.slice(0, BUSINESS_DESCRIPTION_PREVIEW_MAX_LENGTH).trimEnd()}...`;
}

function BalancedTemplate({
  business,
  balancedHero,
  activeTab,
  isGridVisible,
  noticeBar,
  filtersTopBar,
  ownerActions,
  productFeed,
  pagination,
  hiddenCatalogNotice,
  aboutSection,
  isFiltersOpen,
  onFiltersOpenChange,
}: BalancedTemplateProps) {
  const hasBalancedFilters = activeTab === 'products' && isGridVisible;
  const isMobileViewport = useMediaQuery('(max-width: 900px)');
  const portalTarget = useOverlayPortalTarget(isMobileViewport);
  const [isBusinessInfoOpen, setIsBusinessInfoOpen] = useState(false);
  const businessDetails = [
    {
      icon: 'storefront',
      label: 'Tipo de empresa',
      value: formatStoreType(business.storeType) || 'No especificado',
    },
    {
      icon: 'call',
      label: 'Teléfono',
      value: business.whatsappNumber?.trim() || 'No informado',
    },
    {
      icon: 'location_on',
      label: 'Dirección',
      value: business.address?.trim() || 'No informada',
    },
  ];
  const businessDescriptionPreview = getBusinessDescriptionPreview(business.description);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFiltersOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen, onFiltersOpenChange]);

  useEffect(() => {
    if (!hasBalancedFilters && isFiltersOpen) onFiltersOpenChange(false);
  }, [hasBalancedFilters, isFiltersOpen, onFiltersOpenChange]);

  const drawerContent = (
    <>
      <div className={styles.balancedDrawerHeader}>
        <span className={styles.balancedDrawerTitle}>Filtros</span>
        <button
          type="button"
          className={styles.balancedDrawerClose}
          aria-label="Cerrar filtros"
          onClick={() => onFiltersOpenChange(false)}
        >
          <Icon size={20}>close</Icon>
        </button>
      </div>
      {filtersTopBar}
    </>
  );

  // The mobile drawer is portaled outside the storefront's isolated stacking
  // context so it can paint above the storefront header and the app sidebar.
  const useMobileDrawer = isMobileViewport && portalTarget !== null;
  const mobileDrawer =
    useMobileDrawer && portalTarget
      ? createPortal(
          <>
            {isFiltersOpen && (
              <button
                type="button"
                className={styles.balancedMobileDrawerBackdrop}
                aria-label="Cerrar filtros"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => onFiltersOpenChange(false)}
              />
            )}
            <aside
              className={styles.balancedMobileSidebar}
              data-open={isFiltersOpen}
              data-testid="balanced-mobile-drawer"
              id="balanced-filters"
            >
              {drawerContent}
            </aside>
          </>,
          portalTarget,
        )
      : null;

  return (
    <>
      {activeTab === 'products' && (
        <div className={styles.productsStack}>
          {noticeBar}
          {isGridVisible ? (
            <>
              <div className={styles.balancedToolbar}>
                {hasBalancedFilters && (
                  <button
                    type="button"
                    className={styles.balancedFiltersButton}
                    aria-label="Abrir filtros"
                    aria-expanded={isFiltersOpen}
                    aria-controls="balanced-filters"
                    onClick={() => onFiltersOpenChange(true)}
                  >
                    Filtros
                  </button>
                )}
                <div className={styles.balancedToolbarActions}>{ownerActions}</div>
              </div>
              <div className={styles.balancedLayout} data-testid="balanced-layout">
                <div className={styles.balancedRail}>
                  {balancedHero ? (
                    <div className={styles.balancedHeroSlot} data-testid="balanced-hero-slot">
                      {balancedHero}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className={styles.balancedBusinessInfo}
                    data-testid="balanced-business-info"
                    aria-haspopup="dialog"
                    aria-expanded={isBusinessInfoOpen}
                    aria-controls="balanced-business-info-dialog"
                    onClick={() => setIsBusinessInfoOpen(true)}
                  >
                    <span className={styles.balancedBusinessInfoHeading}>
                      <span>Nosotros</span>
                      <Icon size={18} aria-hidden="true">
                        chevron_right
                      </Icon>
                    </span>
                    {businessDescriptionPreview && (
                      <span className={styles.balancedBusinessInfoDescription}>
                        {businessDescriptionPreview}
                      </span>
                    )}
                    {businessDetails.map((detail) => (
                      <span className={styles.balancedBusinessInfoRow} key={detail.label}>
                        <Icon size={18} aria-hidden="true">
                          {detail.icon}
                        </Icon>
                        <span className={styles.balancedBusinessInfoText}>
                          <span className={styles.balancedBusinessInfoLabel}>{detail.label}</span>
                          <strong className={styles.balancedBusinessInfoValue}>
                            {detail.value}
                          </strong>
                        </span>
                      </span>
                    ))}
                  </button>
                  {useMobileDrawer ? null : (
                    <aside
                      className={styles.balancedSidebar}
                      data-open={isFiltersOpen}
                      id="balanced-filters"
                    >
                      {drawerContent}
                    </aside>
                  )}
                </div>
                <div className={styles.balancedMain}>
                  {productFeed}
                  {pagination}
                </div>
              </div>
              {mobileDrawer}
            </>
          ) : (
            hiddenCatalogNotice
          )}
        </div>
      )}
      {activeTab === 'about' && aboutSection}
      <Dialog
        id="balanced-business-info-dialog"
        className={styles.balancedBusinessInfoDialog}
        open={isBusinessInfoOpen}
        onClose={() => setIsBusinessInfoOpen(false)}
      >
        <div slot="headline">Nosotros</div>
        <div slot="content" className={styles.balancedBusinessInfoDialogContent}>
          <div className={styles.balancedBusinessInfoDialogAbout}>{aboutSection}</div>
        </div>
        <div slot="actions">
          <Button variant="text" onClick={() => setIsBusinessInfoOpen(false)}>
            Cerrar
          </Button>
        </div>
      </Dialog>
    </>
  );
}

interface MinimalistTemplateProps {
  activeTab: string;
  isGridVisible: boolean;
  noticeBar: ReactNode;
  filtersTopBar: ReactNode;
  ownerActions: ReactNode;
  productFeed: ReactNode;
  pagination: ReactNode;
  hiddenCatalogNotice: ReactNode;
  aboutSection: ReactNode;
}

function MinimalistTemplate({
  activeTab,
  isGridVisible,
  noticeBar,
  filtersTopBar,
  ownerActions,
  productFeed,
  pagination,
  hiddenCatalogNotice,
  aboutSection,
}: MinimalistTemplateProps) {
  return (
    <div className={styles.minimalistLayout} data-testid="minimalist-layout" id="products-grid">
      {noticeBar}
      {activeTab === 'products' && (
        <div className={styles.minimalistProducts}>
          {isGridVisible ? (
            <>
              {filtersTopBar}
              <h2 className={styles.minimalistSectionTitle}>Nuestros Productos</h2>
              {ownerActions}
              {productFeed}
              {pagination}
            </>
          ) : (
            hiddenCatalogNotice
          )}
        </div>
      )}
      {activeTab === 'about' && aboutSection}
    </div>
  );
}
