'use client';

import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import type { ProductGridSection, StorefrontTemplateId, StorefrontTheme } from '@/core/storefront';
import type { BrandFilterOption } from '@/features/products/hooks/useProductFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import type { PublicBusiness } from '@/types/business';
import type { ProductCategory } from '@/types/product';
import type { Dispatch, SetStateAction } from 'react';
import Feed from '../../../(main)/home/Feed';
import FilterBar from '../../../(main)/home/FilterBar';
import Pagination from '../../../(main)/home/Pagination';
import ProductFiltersTopBar from '../../../(main)/home/components/ProductFiltersTopBar';
import { StorefrontAboutSection } from '../StorefrontAboutSection';
import { CatalogCartPill } from './CatalogCartPill';
import { HiddenCatalogNotice } from './HiddenCatalogNotice';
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
  const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  const start = (currentPage - 1) * PAGE_SIZE;
  const paginatedProducts = filteredProducts.slice(start, start + PAGE_SIZE);

  const isCatalogLayout = templateId === 'catalog';

  const filterBar = (
    <FilterBar
      business={business}
      activeTab={activeTab}
      onTabChange={onTabChange}
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
    />
  );

  const filtersTopBar = (
    <ProductFiltersTopBar
      categories={categories}
      selectedCategories={selectedCategories}
      onCategoryChange={(id, checked) => {
        onSelectedCategoriesChange((prev) =>
          checked ? [...prev, id] : prev.filter((c) => c !== id),
        );
        onPageChange(1);
      }}
      minPrice={absoluteMin}
      maxPrice={absoluteMax}
      currentMinPrice={currentMinPrice}
      currentMaxPrice={currentMaxPrice}
      onPriceRangeChange={(min, max) => {
        onCurrentMinPriceChange(min);
        onCurrentMaxPriceChange(max);
        onPageChange(1);
      }}
      showDiscountedOnly={showDiscountedOnly}
      onDiscountToggle={(checked) => {
        onShowDiscountedOnlyChange(checked);
        onPageChange(1);
      }}
      onClearFilters={() => {
        onClearFilters();
        onPageChange(1);
      }}
      hasActiveFilters={hasActiveFilters}
      selectedBrands={selectedBrands}
      onBrandChange={(brand, checked) => {
        onSelectedBrandsChange((prev) =>
          checked ? [...prev, brand] : prev.filter((b) => b !== brand),
        );
        onPageChange(1);
      }}
      brandOptions={brandOptions}
      variant={isCatalogLayout ? 'sidebar' : 'bar'}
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
      cardVariant={isCatalogLayout ? 'catalog' : 'default'}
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

  if (isCatalogLayout) {
    return (
      <div className={styles.catalogLayout} data-testid="catalog-layout">
        <aside className={styles.catalogSidebar}>
          <div className={styles.catalogBrand}>
            <span className={styles.catalogBrandName}>{business.name}</span>
          </div>
          {activeTab === 'products' && isGridVisible ? filtersTopBar : null}
        </aside>
        <div className={styles.catalogMain}>
          <div className={styles.catalogHeader}>
            <div className={styles.catalogHeaderMain}>{filterBar}</div>
            {!isStaff && <CatalogCartPill />}
          </div>
          {activeTab === 'products' && productsContent}
          {activeTab === 'about' && aboutSection}
        </div>
      </div>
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
