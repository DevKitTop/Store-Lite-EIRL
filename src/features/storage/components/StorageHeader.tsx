import { AlertSnackbar, Button, Icon } from '@/shared/components/ui';
import { getBusinessPath } from '@/shared/utils/url';
import { useNotificationsContext } from '@app/[slug]/(app)/context/NotificationsContext';
import { usePermissions } from '@app/[slug]/(app)/context/PermissionsContext';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStorage } from '../context/StorageContext';
import type { Product } from '../data';
import { ExportModal } from './ExportModal';
import { ImportProgressDialog } from './import/ImportProgressDialog';
import { ImportPreviewDialog } from './ImportPreviewDialog';
import { ImportSourceModal } from './ImportSourceModal';
import { NotificationsPanel } from './NotificationsPanel';
import { StatsHeader } from './StatsHeader';
import { StockHistoryModal } from './StockHistoryModal';

interface StorageHeaderProps {
  productsCount: number;
  allProducts: Product[];
  categories?: string[];
  businessName?: string;
  businessLogoUrl?: string | null;
  businessCreatedAt?: string | null;
  onAddProduct: () => void;
}

interface ImportRowInput {
  name: string;
  description?: string;
  category: string;
  stock: number;
  price: number;
  status: string;
  imageUrl?: string;
  brand?: string;
  externalCode?: string;
  tags?: string[];
  secondPrice?: number;
  saleStatus?: string;
  shippingInfo?: string;
  seoTitle?: string;
  seoDescription?: string;
  metadata?: Record<string, unknown>;
}

export const StorageHeader = ({
  productsCount,
  allProducts,
  categories,
  businessName,
  businessLogoUrl,
  businessCreatedAt,
  onAddProduct,
}: StorageHeaderProps) => {
  const { can, isOwner } = usePermissions();
  const { entitlements, refreshProducts } = useStorage();
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showImportWarning, setShowImportWarning] = useState(false);

  // Progress dialog state
  const [progressOpen, setProgressOpen] = useState(false);
  const [importRows, setImportRows] = useState<ImportRowInput[]>([]);

  // Notifications state
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [realtimeToast, setRealtimeToast] = useState<{
    id: string;
    title: string;
    message: string;
  } | null>(null);

  const {
    unreadCount,
    notifications,
    isLoading: notifLoading,
    markAsRead,
    subscribeToNewNotifications,
  } = useNotificationsContext();

  // Subscribe to real-time new notifications
  useEffect(() => {
    const clearToastIfMatches = (notifId: string) => {
      setRealtimeToast((prev) => (prev?.id === notifId ? null : prev));
    };

    const unsubscribe = subscribeToNewNotifications((notif) => {
      setRealtimeToast({
        id: notif.id,
        title: notif.title,
        message: notif.message,
      });
      setTimeout(() => clearToastIfMatches(notif.id), 5000);
    });

    return unsubscribe;
  }, [subscribeToNewNotifications]);

  const params = useParams();
  const slug = params?.slug as string;
  const router = useRouter();

  const handleImportClick = () => {
    if (window.innerWidth <= 425) {
      setShowImportWarning(true);
    } else {
      setSourceModalOpen(true);
    }
  };

  const handleFileSelected = (file: File) => {
    setSourceModalOpen(false);
    setSelectedFile(file);
    setImportDialogOpen(true);
  };

  const handlePreviewClose = () => {
    setImportDialogOpen(false);
    setSelectedFile(null);
  };

  // Called when user clicks "Importar N productos" in the preview dialog
  const handleImportStart = (rows: ImportRowInput[], _businessSlug: string) => {
    setImportDialogOpen(false);
    setSelectedFile(null);
    setImportRows(rows);
    setProgressOpen(true);
  };

  // Called when progress dialog is done ("Aceptar")
  const handleProgressComplete = () => {
    setProgressOpen(false);
    setImportRows([]);
    refreshProducts()
      .then(() => router.refresh())
      .catch(() => {
        console.error('Failed to refresh products');
      });
  };

  // Called when progress dialog is closed while importing (user cancels)
  const handleProgressClose = () => {
    setProgressOpen(false);
    setImportRows([]);
  };

  return (
    <>
      <header className="storage-header">
        <div className="storage-title-wrap">
          <h1 className="storage-title">Almacén</h1>
          <div className="product-count-wrapper">
            <p className="product-count">
              {productsCount} productos
              <span aria-hidden="true">·</span>
              <a
                className="store-link"
                href={getBusinessPath(slug)}
                target="_blank"
                rel="noopener noreferrer"
                title={`Ver ${slug}.storelite.app`}
              >
                {slug}.storelite.app
                <Icon size={14}>open_in_new</Icon>
              </a>
            </p>
            {entitlements && entitlements.maxProducts !== Infinity && (
              <div
                className={`limit-badge ${productsCount >= entitlements.maxProducts ? 'limit-reached' : ''}`}
              >
                Límite: {entitlements.maxProducts}
              </div>
            )}
          </div>
        </div>

        <div className="header-actions">
          <Button
            variant="outlined"
            className="btn-secondary"
            onClick={() => setHistoryModalOpen(true)}
          >
            <Icon slot="icon" size={18}>
              history
            </Icon>
            <span>Historial de stock</span>
          </Button>

          {(isOwner || can('products.edit')) && (
            <Button variant="outlined" onClick={handleImportClick} className="btn-import">
              <Icon slot="icon" size={23}>
                download
              </Icon>
              <span>Importar</span>
            </Button>
          )}

          <Button
            variant="outlined"
            className="btn-secondary"
            onClick={() => setExportModalOpen(true)}
          >
            <Icon slot="icon" size={18}>
              upload
            </Icon>
            <span>Exportar</span>
          </Button>

          {(isOwner || can('products.create')) && (
            <Button variant="filled" onClick={onAddProduct} className="btn-add-product">
              <Icon slot="icon" size={23}>
                add
              </Icon>
              <span>Añadir Producto</span>
            </Button>
          )}

          <button
            onClick={() => setNotificationsOpen(true)}
            className="notifications-btn"
            title={`${unreadCount} notificaciones sin leer`}
          >
            <Icon>notifications</Icon>
            {unreadCount > 0 && (
              <span className="notifications-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </button>
        </div>
      </header>

      {/* Import warning on small screens */}
      <AlertSnackbar
        icon="info"
        description="La importación está disponible solo en pantallas mayores a 425px para una mejor visualización."
        color="warning"
        position="bottom-center"
        open={showImportWarning}
        onClose={() => setShowImportWarning(false)}
        autoCloseDuration={4000}
      />

      {/* Notifications panel */}
      <NotificationsPanel
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        isLoading={notifLoading}
        unreadCount={unreadCount}
        markAsRead={markAsRead}
      />

      {/* Real-time toast for new notifications */}
      {realtimeToast && (
        <div className="realtime-toast">
          <div className="realtime-toast-icon">
            <Icon>notifications</Icon>
          </div>
          <div className="realtime-toast-content">
            <span className="realtime-toast-title">{realtimeToast.title}</span>
            <span className="realtime-toast-message">{realtimeToast.message}</span>
          </div>
          <button className="realtime-toast-close" onClick={() => setRealtimeToast(null)}>
            <Icon>close</Icon>
          </button>
        </div>
      )}

      {/* Step 1: choose source */}
      <ImportSourceModal
        open={sourceModalOpen}
        onClose={() => setSourceModalOpen(false)}
        onFileSelected={handleFileSelected}
      />

      {/* Step 2: preview & confirm import */}
      <ImportPreviewDialog
        open={importDialogOpen}
        file={selectedFile}
        onClose={handlePreviewClose}
        onImportStart={handleImportStart}
      />

      {/* Step 3: progress & results */}
      <ImportProgressDialog
        open={progressOpen}
        businessSlug={slug}
        rows={importRows}
        onComplete={handleProgressComplete}
        onClose={handleProgressClose}
      />

      <StatsHeader products={allProducts} />

      <StockHistoryModal
        open={historyModalOpen}
        slug={slug}
        onClose={() => setHistoryModalOpen(false)}
      />

      <ExportModal
        open={exportModalOpen}
        slug={slug}
        businessName={businessName}
        businessLogoUrl={businessLogoUrl}
        businessCreatedAt={businessCreatedAt}
        categories={categories}
        products={allProducts}
        onClose={() => setExportModalOpen(false)}
      />
    </>
  );
};
