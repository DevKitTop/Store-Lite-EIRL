'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import type { ProductGridSection, StorefrontTemplateId, StorefrontTheme } from '@/core/storefront';
import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { Icon } from '@/shared/components/ui';
import type { PublicBusiness } from '@/types/business';
import type { ProductCategory } from '@/types/product';
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import Feed from '../../../(main)/home/Feed';
import FilterBar from '../../../(main)/home/FilterBar';
import Pagination from '../../../(main)/home/Pagination';
import ProductFiltersTopBar from '../../../(main)/home/components/ProductFiltersTopBar';
import { StorefrontAboutSection } from '../StorefrontAboutSection';
import { CatalogCartPill } from './CatalogCartPill';
import { CategoryChips } from './CategoryChips';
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

export interface StorefrontProductGridSectionProps {
  section: ProductGridSection;
  /** Effective storefront template id (persisted or seller preview). */
  templateId?: StorefrontTemplateId | null;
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
  storefrontTheme?: StorefrontTheme;
  previewCardTheme?: StorefrontTheme;
  trustSignal?: BusinessTrustScore | null;
  onShowLookupModal: () => void;
}

export function StorefrontProductGridSection({
  section,
  templateId,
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

  const visibleProducts = isMinimalistLayout
    ? sortMinimalistProducts(filteredProducts, minimalistSort)
    : filteredProducts;
  const totalPages = Math.ceil(visibleProducts.length / PAGE_SIZE);
  const start = (currentPage - 1) * PAGE_SIZE;
  const paginatedProducts = visibleProducts.slice(start, start + PAGE_SIZE);

  let filtersVariant: 'bar' | 'sidebar' | 'cards' = 'bar';
  if (isCatalogLayout) {
    filtersVariant = 'sidebar';
  } else if (isBalancedLayout) {
    filtersVariant = 'cards';
  }

  let feedCardVariant: 'default' | 'catalog' | 'balanced' | 'minimal' = 'default';
  if (isCatalogLayout) {
    feedCardVariant = 'catalog';
  } else if (isBalancedLayout) {
    feedCardVariant = 'balanced';
  } else if (isMinimalistLayout) {
    feedCardVariant = 'minimal';
  }

  const filterBar = (
    <FilterBar
      business={business}
      activeTab={activeTab}
      onTabChange={onTabChange}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
    />
  );

  const handleCategoryChange = (id: string, checked: boolean) => {
    onSelectedCategoriesChange((prev) => (checked ? [...prev, id] : prev.filter((c) => c !== id)));
    onPageChange(1);
  };

  const handlePriceRangeChange = (min: number, max: number) => {
    onCurrentMinPriceChange(min);
    onCurrentMaxPriceChange(max);
    onPageChange(1);
  };

  const handleDiscountToggle = (checked: boolean) => {
    onShowDiscountedOnlyChange(checked);
    onPageChange(1);
  };

  const handleBrandChange = (brand: string, checked: boolean) => {
    onSelectedBrandsChange((prev) =>
      checked ? [...prev, brand] : prev.filter((b) => b !== brand),
    );
    onPageChange(1);
  };

  const handleClearFilters = () => {
    onClearFilters();
    onPageChange(1);
  };

  const filtersTopBar = isMinimalistLayout ? (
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
  ) : (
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

  const categoryChips = (
    <CategoryChips
      categories={categories}
      selectedCategoryIds={selectedCategories}
      onSelectCategory={(categoryId) => {
        onSelectedCategoriesChange(categoryId ? [categoryId] : []);
        onPageChange(1);
      }}
    />
  );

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
        isStaff={isStaff}
        activeTab={activeTab}
        isGridVisible={isGridVisible}
        filterBar={filterBar}
        filtersTopBar={filtersTopBar}
        noticeBar={noticeBar}
        ownerActions={ownerActions}
        productFeed={productFeed}
        pagination={pagination}
        hiddenCatalogNotice={hiddenCatalogNotice}
        aboutSection={aboutSection}
      />
    );
  }

  if (isBalancedLayout) {
    return (
      <BalancedTemplate
        filterBar={filterBar}
        activeTab={activeTab}
        isGridVisible={isGridVisible}
        noticeBar={noticeBar}
        categoryChips={categoryChips}
        filtersTopBar={filtersTopBar}
        ownerActions={ownerActions}
        productFeed={productFeed}
        pagination={pagination}
        hiddenCatalogNotice={hiddenCatalogNotice}
        aboutSection={aboutSection}
      />
    );
  }

  if (isMinimalistLayout) {
    return (
      <MinimalistTemplate
        filterBar={filterBar}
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
  isStaff: boolean;
  activeTab: string;
  isGridVisible: boolean;
  filterBar: ReactNode;
  filtersTopBar: ReactNode;
  noticeBar: ReactNode;
  ownerActions: ReactNode;
  productFeed: ReactNode;
  pagination: ReactNode;
  hiddenCatalogNotice: ReactNode;
  aboutSection: ReactNode;
}

function CatalogTemplate({
  business,
  isStaff,
  activeTab,
  isGridVisible,
  filterBar,
  filtersTopBar,
  noticeBar,
  ownerActions,
  productFeed,
  pagination,
  hiddenCatalogNotice,
  aboutSection,
}: CatalogTemplateProps) {
  const hasCatalogFilters = activeTab === 'products' && isGridVisible;
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFiltersOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen]);

  useEffect(() => {
    if (!hasCatalogFilters) setIsFiltersOpen(false);
  }, [hasCatalogFilters]);

  const productsContent = (
    <div className={styles.productsStack}>
      {noticeBar}
      {isGridVisible ? (
        <>
          {ownerActions}
          {productFeed}
          {pagination}
        </>
      ) : (
        hiddenCatalogNotice
      )}
    </div>
  );

  return (
    <div className={styles.catalogLayout} data-testid="catalog-layout">
      {isFiltersOpen && (
        <button
          type="button"
          className={styles.catalogDrawerBackdrop}
          aria-label="Cerrar filtros"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setIsFiltersOpen(false)}
        />
      )}
      <aside className={styles.catalogSidebar} data-open={isFiltersOpen} id="catalog-filters">
        <div className={styles.catalogBrand}>
          <span className={styles.catalogBrandName}>{business.name}</span>
          <button
            type="button"
            className={styles.catalogDrawerClose}
            aria-label="Cerrar filtros"
            onClick={() => setIsFiltersOpen(false)}
          >
            <Icon size={20}>close</Icon>
          </button>
        </div>
        {activeTab === 'products' && isGridVisible ? filtersTopBar : null}
      </aside>
      <div className={styles.catalogMain}>
        <div className={styles.catalogHeader}>
          <div className={styles.catalogHeaderMain}>{filterBar}</div>
          {hasCatalogFilters && (
            <button
              type="button"
              className={styles.catalogFiltersButton}
              aria-label="Abrir filtros"
              aria-expanded={isFiltersOpen}
              aria-controls="catalog-filters"
              onClick={() => setIsFiltersOpen(true)}
            >
              Filtros
            </button>
          )}
          {!isStaff && <CatalogCartPill />}
        </div>
        {activeTab === 'products' && productsContent}
        {activeTab === 'about' && aboutSection}
      </div>
    </div>
  );
}

interface BalancedTemplateProps {
  filterBar: ReactNode;
  activeTab: string;
  isGridVisible: boolean;
  noticeBar: ReactNode;
  categoryChips: ReactNode;
  filtersTopBar: ReactNode;
  ownerActions: ReactNode;
  productFeed: ReactNode;
  pagination: ReactNode;
  hiddenCatalogNotice: ReactNode;
  aboutSection: ReactNode;
}

function BalancedTemplate({
  filterBar,
  activeTab,
  isGridVisible,
  noticeBar,
  categoryChips,
  filtersTopBar,
  ownerActions,
  productFeed,
  pagination,
  hiddenCatalogNotice,
  aboutSection,
}: BalancedTemplateProps) {
  const hasBalancedFilters = activeTab === 'products' && isGridVisible;
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFiltersOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen]);

  useEffect(() => {
    if (!hasBalancedFilters) setIsFiltersOpen(false);
  }, [hasBalancedFilters]);

  return (
    <>
      {filterBar}
      {activeTab === 'products' && (
        <div className={styles.productsStack}>
          {noticeBar}
          {isGridVisible ? (
            <>
              <div className={styles.balancedToolbar}>
                {categoryChips}
                {hasBalancedFilters && (
                  <button
                    type="button"
                    className={styles.balancedFiltersButton}
                    aria-label="Abrir filtros"
                    aria-expanded={isFiltersOpen}
                    aria-controls="balanced-filters"
                    onClick={() => setIsFiltersOpen(true)}
                  >
                    Filtros
                  </button>
                )}
              </div>
              <div className={styles.balancedLayout} data-testid="balanced-layout">
                {isFiltersOpen && (
                  <button
                    type="button"
                    className={styles.balancedDrawerBackdrop}
                    aria-label="Cerrar filtros"
                    aria-hidden="true"
                    tabIndex={-1}
                    onClick={() => setIsFiltersOpen(false)}
                  />
                )}
                <aside
                  className={styles.balancedSidebar}
                  data-open={isFiltersOpen}
                  id="balanced-filters"
                >
                  <div className={styles.balancedDrawerHeader}>
                    <span className={styles.balancedDrawerTitle}>Filtros</span>
                    <button
                      type="button"
                      className={styles.balancedDrawerClose}
                      aria-label="Cerrar filtros"
                      onClick={() => setIsFiltersOpen(false)}
                    >
                      <Icon size={20}>close</Icon>
                    </button>
                  </div>
                  {filtersTopBar}
                </aside>
                <div className={styles.balancedMain}>
                  {ownerActions}
                  {productFeed}
                  {pagination}
                </div>
              </div>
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

interface MinimalistTemplateProps {
  filterBar: ReactNode;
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
  filterBar,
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
      {filterBar}
      {activeTab === 'products' && (
        <div className={styles.minimalistProducts}>
          {isGridVisible ? (
            <>
              {filtersTopBar}
              <h2 className={styles.minimalistSectionTitle}>Productos</h2>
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
