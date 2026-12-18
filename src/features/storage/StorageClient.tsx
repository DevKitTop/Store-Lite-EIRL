'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import './storage.css';

// Components
import { BulkActionModal, type BulkActionType } from './components/BulkActionModal';
import { CatalogHealthBanner } from './components/CatalogHealthBanner';
import { CreateProductSheet } from './components/CreateProductSheet';
import { DeleteProductDialog } from './components/DeleteProductDialog';
import { ProductTable } from './components/ProductTable';
import { StorageHeader } from './components/StorageHeader';
import { TableControls } from './components/TableControls';
import { TablePagination } from './components/TablePagination';
import { ViewChips } from './components/ViewChips';

// Hooks & Logic
import type { SaveProductMediaItem, SaveProductPayload } from '@/types/storage';
import { bulkUpdateProducts, type BulkUpdatePayload } from './actions/bulkProducts';
import { getProductLockState } from './actions/products';
import { StorageProvider, useStorage } from './context/StorageContext';
import type { Product } from './data';
import { useExtraColumns } from './hooks/useExtraColumns';
import { toggleProductStatus } from './isolatedUpdateAction';

import { AlertSnackbar } from '@/shared/components/ui/feedback/AlertSnackbar';

function StorageContent({
  businessId: _businessId,
  businessName,
  businessLogoUrl,
  businessCreatedAt,
}: {
  businessId: string;
  businessName?: string;
  businessLogoUrl?: string | null;
  businessCreatedAt?: string | null;
}) {
  const params = useParams();
  const slug = params?.slug as string;
  // Delete dialog state
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Create/Edit sheet state
  const [isCreateSheetOpen, setIsCreateSheetOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [productLocked, setProductLocked] = useState(false);
  const [focusStockOnOpen, setFocusStockOnOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<BulkActionType | null>(null);
  const [bulkSelectedProducts, setBulkSelectedProducts] = useState<Product[]>([]);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSelectionResetKey, setBulkSelectionResetKey] = useState(0);

  // Alert State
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

  const showAlert = (description: string, color: 'success' | 'error', icon: string) => {
    setAlert({ open: true, description, color, icon });
  };

  const {
    products,
    allFilteredProducts,
    categories,
    totalFiltered,
    totalPages,
    currentPage,
    setCurrentPage,
    sortConfig,
    handleSort,
    totalProducts,
    deleteProduct,
    updateProduct,
    saveProductBackground,
    isLoading,
    hasError,
    refreshProducts,
  } = useStorage();

  const extraColumns = useExtraColumns(slug, allFilteredProducts);

  if (isLoading && products.length === 0) {
    return (
      <div className="storage-loading-container">
        <div className="spinner-large" />
        <p>Cargando almacén...</p>
      </div>
    );
  }

  if (hasError && products.length === 0) {
    return (
      <div className="storage-loading-container">
        <p>No pudimos cargar los productos.</p>
        <button type="button" className="page-btn" onClick={() => refreshProducts()}>
          Reintentar
        </button>
      </div>
    );
  }

  // --- Delete handlers ---
  const handleDeleteClick = (product: Product) => {
    setProductToDelete(product);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async (id: string) => {
    setIsDeleteDialogOpen(false);
    setProductToDelete(null);

    const result = await deleteProduct(id);
    if (!result.success) {
      showAlert(result.error || 'Error al eliminar el producto', 'error', 'error');
    }
  };

  // --- Create/Edit handlers ---
  const handleEditClick = async (product: Product, options?: { focusStock?: boolean }) => {
    setFocusStockOnOpen(Boolean(options?.focusStock));
    setProductToEdit(product);
    setIsCreateSheetOpen(true);
    // Fetch payment lock state to mirror frozen title/price fields (UX only — server guards are authoritative)
    const res = await getProductLockState(product.id);
    setProductLocked(res.locked);
  };

  const handleSaveProduct = async (
    optimisticProduct: Product,
    payload: SaveProductPayload,
    media: SaveProductMediaItem[],
    isEdit: boolean,
  ) => {
    // El background save ya actualiza la UI optimista por dentro
    const result = await saveProductBackground({
      payload,
      media,
      isEdit,
      initialProduct: productToEdit,
      optimisticProduct,
    });

    if (result.success) {
      setIsCreateSheetOpen(false);
      setProductToEdit(null);
      showAlert(isEdit ? 'Producto actualizado' : 'Producto guardado', 'success', 'check_circle');
    } else {
      showAlert(result.error || 'No se pudo guardar el producto', 'error', 'error');
    }
  };

  const handleStatusToggle = async (product: Product, nextIsActive: boolean) => {
    const previousStatus = product.status;
    updateProduct({ ...product, status: nextIsActive ? 'ACTIVO' : 'NO ACTIVO' });

    try {
      const result = await toggleProductStatus(product.id, !nextIsActive, slug);
      if (!result.success) {
        updateProduct({ ...product, status: previousStatus });
        showAlert(result.error || 'No se pudo actualizar el estado del producto', 'error', 'error');
        return;
      }

      updateProduct({ ...product, status: result.newStatus ? 'ACTIVO' : 'NO ACTIVO' });
    } catch (error: unknown) {
      updateProduct({ ...product, status: previousStatus });
      showAlert(
        error instanceof Error ? error.message : 'No se pudo actualizar el estado del producto',
        'error',
        'error',
      );
    }
  };

  const handleCloseProductSheet = () => {
    setIsCreateSheetOpen(false);
    setProductToEdit(null);
    setProductLocked(false);
    setFocusStockOnOpen(false);
  };

  const handleOpenBulkAction = (action: BulkActionType, selected: Product[]) => {
    setBulkAction(action);
    setBulkSelectedProducts(selected);
    setBulkError(null);
  };

  const handleCloseBulkAction = () => {
    if (isBulkSubmitting) return;
    setBulkAction(null);
    setBulkSelectedProducts([]);
    setBulkError(null);
  };

  const handleConfirmBulkAction = async (payload: BulkUpdatePayload) => {
    if (bulkSelectedProducts.length === 0) return;

    setIsBulkSubmitting(true);
    setBulkError(null);

    try {
      const result = await bulkUpdateProducts(
        slug,
        bulkSelectedProducts.map((product) => product.id),
        payload,
      );

      if (!result.success) {
        setBulkError(result.error || 'No se pudieron actualizar los productos');
        return;
      }

      const updatedSet = new Set(result.updatedIds ?? bulkSelectedProducts.map((p) => p.id));
      bulkSelectedProducts.forEach((product) => {
        if (!updatedSet.has(product.id)) return;

        if (payload.type === 'status') {
          updateProduct({ ...product, status: payload.status });
        } else if (payload.type === 'category') {
          updateProduct({
            ...product,
            category: payload.categoryName?.trim() || 'Sin categoria',
          });
        } else if (payload.type === 'stock') {
          updateProduct({ ...product, stock: payload.stock });
        }
      });

      const updatedCount = updatedSet.size;
      showAlert(
        `${updatedCount} ${updatedCount === 1 ? 'producto actualizado' : 'productos actualizados'} correctamente`,
        'success',
        'check_circle',
      );
      setBulkAction(null);
      setBulkSelectedProducts([]);
      setBulkSelectionResetKey((prev) => prev + 1);
    } catch (error: unknown) {
      setBulkError(
        error instanceof Error ? error.message : 'No se pudieron actualizar los productos',
      );
    } finally {
      setIsBulkSubmitting(false);
    }
  };

  return (
    <>
      <StorageHeader
        productsCount={totalProducts}
        allProducts={allFilteredProducts}
        categories={categories.map((category) => category.name)}
        businessName={businessName}
        businessLogoUrl={businessLogoUrl}
        businessCreatedAt={businessCreatedAt}
        onAddProduct={() => {
          setProductToEdit(null);
          setProductLocked(false);
          setFocusStockOnOpen(false);
          setIsCreateSheetOpen(true);
        }}
      />

      <CatalogHealthBanner />

      <main className="storage-content" style={{ position: 'relative' }}>
        <TableControls extraColumns={extraColumns} />

        <ViewChips />

        <ProductTable
          products={products}
          sortConfig={sortConfig}
          onSort={handleSort}
          onEdit={handleEditClick}
          onDelete={handleDeleteClick}
          onStatusToggle={handleStatusToggle}
          onBulkAction={handleOpenBulkAction}
          bulkSelectionResetKey={bulkSelectionResetKey}
          visibleExtraColumns={extraColumns.visibleColumns}
        />

        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalFiltered={totalFiltered}
          currentItemsCount={products.length}
          onPageChange={setCurrentPage}
        />
      </main>

      {/* Snackbar Alert */}
      <AlertSnackbar
        open={alert.open}
        description={alert.description}
        color={alert.color}
        icon={alert.icon}
        onClose={() => setAlert((prev) => ({ ...prev, open: false }))}
      />

      {/* Delete confirmation dialog */}
      <DeleteProductDialog
        open={isDeleteDialogOpen}
        product={productToDelete}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
      />

      {/* Bulk edit modal */}
      <BulkActionModal
        open={bulkAction !== null}
        action={bulkAction}
        selectedProducts={bulkSelectedProducts}
        categories={categories.map((category) => category.name)}
        isSubmitting={isBulkSubmitting}
        error={bulkError}
        onClose={handleCloseBulkAction}
        onConfirm={handleConfirmBulkAction}
      />

      {/* Create/Edit product side sheet */}
      <CreateProductSheet
        open={isCreateSheetOpen}
        onClose={handleCloseProductSheet}
        onSave={handleSaveProduct}
        nextId={''}
        initialProduct={productToEdit}
        hasPayments={productLocked}
        focusStock={focusStockOnOpen}
      />
    </>
  );
}

export function StorageClient({
  businessSlug,
  businessId,
  businessName,
  businessLogoUrl,
  businessCreatedAt,
  isOwner,
  permissions,
}: {
  businessSlug: string;
  businessId: string;
  businessName?: string;
  businessLogoUrl?: string | null;
  businessCreatedAt?: string | null;
  isOwner: boolean;
  permissions: string[];
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="storage-container" />;
  }

  return (
    <div className="storage-container">
      <StorageProvider
        businessSlug={businessSlug}
        businessId={businessId}
        isOwner={isOwner}
        permissions={permissions}
      >
        <StorageContent
          businessId={businessId}
          businessName={businessName}
          businessLogoUrl={businessLogoUrl}
          businessCreatedAt={businessCreatedAt}
        />
      </StorageProvider>
    </div>
  );
}
