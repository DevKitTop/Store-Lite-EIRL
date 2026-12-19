'use client';

import { Button, Checkbox, DatePicker, Dialog, Icon, Select } from '@/shared/components/ui';
import { CircularProgress } from '@/shared/components/ui/feedback/Progress';
import { getMaterialSelectValue, type MaterialSelectEvent } from '@/shared/utils';
import { useMemo, useState } from 'react';
import { getSellerExportReport, type SellerRangePreset } from '../actions/exportReport';
import { useCurrency } from '../context/CurrencyContext';
import type { Product } from '../data';
import { exportProductsToExcel } from '../utils/exportExcel';
import {
  buildCustomerCatalogHtml,
  buildSellerReportHtml,
  filterCatalogProducts,
  openPrintDocument,
} from '../utils/exportPdf';
import './ExportModal.css';

export type ExportMode = 'excel' | 'customer-pdf' | 'seller-pdf';

const ALL_EXPORT_MODES: ExportMode[] = ['excel', 'customer-pdf', 'seller-pdf'];

interface ExportModalProps {
  open: boolean;
  slug: string;
  businessName?: string;
  businessLogoUrl?: string | null;
  businessCreatedAt?: string | null;
  categories?: string[];
  products?: Product[];
  defaultMode?: ExportMode;
  allowedModes?: ExportMode[];
  onClose: () => void;
}

function clampToBusinessStart(date: Date, minDate: Date | null): Date {
  if (minDate && date.getTime() < minDate.getTime()) return minDate;
  return date;
}

function computePresetRange(
  preset: SellerRangePreset,
  businessStart: Date | null,
  today: Date,
): { from: Date; to: Date } {
  if (preset === 'all') {
    return { from: businessStart ?? today, to: today };
  }
  if (preset === 'month') {
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    return { from: clampToBusinessStart(monthStart, businessStart), to: today };
  }
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  return { from: clampToBusinessStart(thirtyDaysAgo, businessStart), to: today };
}

function getAvailableCategories(categories: string[] | undefined, products: Product[]): string[] {
  const set = new Set<string>();
  for (const name of categories ?? []) {
    const trimmed = name.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const product of products) {
    set.add(product.category?.trim() || 'Sin categoría');
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'es'));
}

const ExportModalBody = ({
  slug,
  businessName,
  businessLogoUrl,
  businessCreatedAt,
  categories,
  products = [],
  defaultMode = 'excel',
  allowedModes = ALL_EXPORT_MODES,
  onClose,
}: Omit<ExportModalProps, 'open'>) => {
  const { symbol: currencySymbol } = useCurrency();
  const initialMode = allowedModes.includes(defaultMode)
    ? defaultMode
    : (allowedModes[0] ?? 'excel');
  const [mode, setMode] = useState<ExportMode>(initialMode);

  const todayDate = useMemo(() => new Date(), []);
  const businessStartDate = useMemo(
    () => (businessCreatedAt ? new Date(businessCreatedAt) : null),
    [businessCreatedAt],
  );

  const availableCategories = useMemo(
    () => getAvailableCategories(categories, products),
    [categories, products],
  );

  // Customer PDF state
  const [selectedCategories, setSelectedCategories] = useState<string[]>(availableCategories);
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [includeUnpublished, setIncludeUnpublished] = useState(false);

  // Seller PDF state
  const [rangePreset, setRangePreset] = useState<SellerRangePreset>('30d');
  const [customStartDate, setCustomStartDate] = useState<Date | null>(
    () => computePresetRange('30d', businessStartDate, todayDate).from,
  );
  const [customEndDate, setCustomEndDate] = useState<Date | null>(todayDate);
  const [includeSalesChart, setIncludeSalesChart] = useState(true);
  const [includeCategoryChart, setIncludeCategoryChart] = useState(true);
  const [includeTopSelling, setIncludeTopSelling] = useState(true);
  const [includeLeastSelling, setIncludeLeastSelling] = useState(true);
  const [includeNewProducts, setIncludeNewProducts] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCatalog = useMemo(() => {
    if (selectedCategories.length === 0) return [];
    return filterCatalogProducts(products, {
      categories: selectedCategories,
      onlyInStock,
      statusMode: includeUnpublished ? 'both' : 'published',
    });
  }, [products, selectedCategories, onlyInStock, includeUnpublished]);

  const toggleCategory = (category: string) => {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  };

  const hasAnySellerSection =
    includeSalesChart ||
    includeCategoryChart ||
    includeTopSelling ||
    includeLeastSelling ||
    includeNewProducts;

  const handleExportExcel = () => {
    setError(null);
    exportProductsToExcel(products, slug);
    onClose();
  };

  const handleExportCustomerPdf = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const html = buildCustomerCatalogHtml({
        businessName: businessName?.trim() || slug,
        businessLogoUrl,
        currencySymbol,
        selectedCategories,
        products: filteredCatalog,
      });
      const opened = await openPrintDocument(html);
      if (!opened) {
        setError('Permite ventanas emergentes para generar el PDF.');
        return;
      }
      onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportSellerPdf = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const startIso = customStartDate ? customStartDate.toISOString().slice(0, 10) : undefined;
      const endIso = customEndDate ? customEndDate.toISOString().slice(0, 10) : undefined;
      const reportOptions =
        rangePreset === 'custom'
          ? { rangePreset, startDate: startIso, endDate: endIso }
          : { rangePreset };
      const result = await getSellerExportReport(slug, reportOptions);
      if (!result.success || !result.report) {
        setError(result.error || 'No se pudo generar el reporte del seller');
        return;
      }

      const html = buildSellerReportHtml({
        businessName: businessName?.trim() || slug,
        report: result.report,
        options: {
          includeSalesChart,
          includeCategoryChart,
          includeTopSelling,
          includeLeastSelling,
          includeNewProducts,
        },
      });
      const opened = await openPrintDocument(html);
      if (!opened) {
        setError('Permite ventanas emergentes para generar el PDF.');
        return;
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el reporte del seller');
    } finally {
      setIsGenerating(false);
    }
  };

  const catalogCountLabel =
    filteredCatalog.length === 1
      ? '1 producto coincide con los filtros'
      : `${filteredCatalog.length} productos coinciden con los filtros`;

  const headline =
    allowedModes.length === 1 && initialMode === 'seller-pdf'
      ? 'Exportar reporte de ventas'
      : 'Exportar inventario y reportes';

  return (
    <>
      <div slot="headline">{headline}</div>
      <div slot="content" className="export-modal-content">
        {allowedModes.length > 1 && (
          <div className="export-mode-tabs" role="tablist" aria-label="Formato de exportación">
            {allowedModes.includes('excel') && (
              <button
                type="button"
                role="tab"
                disabled={isGenerating}
                aria-selected={mode === 'excel'}
                className={`export-mode-tab ${mode === 'excel' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('excel');
                  setError(null);
                }}
              >
                <Icon>table_view</Icon>
                Excel (.xlsx)
              </button>
            )}
            {allowedModes.includes('customer-pdf') && (
              <button
                type="button"
                role="tab"
                disabled={isGenerating}
                aria-selected={mode === 'customer-pdf'}
                className={`export-mode-tab ${mode === 'customer-pdf' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('customer-pdf');
                  setError(null);
                }}
              >
                <Icon>menu_book</Icon>
                PDF Catálogo
              </button>
            )}
            {allowedModes.includes('seller-pdf') && (
              <button
                type="button"
                role="tab"
                disabled={isGenerating}
                aria-selected={mode === 'seller-pdf'}
                className={`export-mode-tab ${mode === 'seller-pdf' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('seller-pdf');
                  setError(null);
                }}
              >
                <Icon>analytics</Icon>
                PDF Seller
              </button>
            )}
          </div>
        )}

        {mode === 'excel' && (
          <div className="export-panel">
            <p className="export-description">
              Descarga un archivo <strong>.xlsx</strong> con los datos internos de tus{' '}
              <strong>{products.length}</strong> productos, separados por{' '}
              <strong>una hoja por categoría</strong> más una hoja <strong>Resumen</strong> con el
              conteo y valor total del inventario.
            </p>
          </div>
        )}

        {mode === 'customer-pdf' && (
          <div className="export-panel">
            <div className="export-section">
              <div className="export-section-header">
                <span>Categorías a incluir</span>
                <button
                  type="button"
                  className="export-link-btn"
                  onClick={() =>
                    setSelectedCategories(
                      selectedCategories.length === availableCategories.length
                        ? []
                        : availableCategories,
                    )
                  }
                >
                  {selectedCategories.length === availableCategories.length
                    ? 'Quitar todas'
                    : 'Seleccionar todas'}
                </button>
              </div>
              <div className="export-checks-grid">
                {availableCategories.map((category) => (
                  <label key={category} className="export-check-item">
                    <Checkbox
                      touchTarget="none"
                      checked={selectedCategories.includes(category)}
                      disabled={isGenerating}
                      onChange={() => toggleCategory(category)}
                    />
                    <span>{category}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="export-section">
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={onlyInStock}
                  disabled={isGenerating}
                  onChange={(e) => setOnlyInStock((e.target as HTMLInputElement).checked)}
                />
                <span>Solo productos con stock (&gt; 0)</span>
              </label>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeUnpublished}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeUnpublished((e.target as HTMLInputElement).checked)}
                />
                <span>Incluir sin publicar</span>
              </label>
            </div>

            <p className="export-count-note">{catalogCountLabel}</p>
            {isGenerating && (
              <div className="export-loading">
                <CircularProgress indeterminate style={{ width: 24, height: 24 }} />
                <span>Generando catálogo PDF...</span>
              </div>
            )}
          </div>
        )}

        {mode === 'seller-pdf' && (
          <div className="export-panel">
            <div className="export-section">
              <div className="export-section-header">
                <span>Gráficos y período</span>
              </div>
              <Select
                label="Rango de fechas"
                value={rangePreset}
                disabled={isGenerating}
                menu-positioning="fixed"
                onInput={(e: MaterialSelectEvent) => {
                  const nextPreset = getMaterialSelectValue(e) as SellerRangePreset;
                  setRangePreset(nextPreset);
                  if (nextPreset !== 'custom') {
                    const nextRange = computePresetRange(nextPreset, businessStartDate, todayDate);
                    setCustomStartDate(nextRange.from);
                    setCustomEndDate(nextRange.to);
                  }
                }}
                options={[
                  { label: 'Últimos 30 días', value: '30d' },
                  { label: 'Este mes', value: 'month' },
                  { label: 'Desde el inicio del negocio', value: 'all' },
                  { label: 'Rango personalizado', value: 'custom' },
                ]}
              />
              <div className="export-date-row">
                <DatePicker
                  label="Desde"
                  value={
                    rangePreset === 'custom'
                      ? customStartDate
                      : computePresetRange(rangePreset, businessStartDate, todayDate).from
                  }
                  disabled={isGenerating || rangePreset !== 'custom'}
                  minDate={businessStartDate}
                  maxDate={todayDate}
                  onChange={(date) => setCustomStartDate(date)}
                />
                <DatePicker
                  label="Hasta"
                  value={
                    rangePreset === 'custom'
                      ? customEndDate
                      : computePresetRange(rangePreset, businessStartDate, todayDate).to
                  }
                  disabled={isGenerating || rangePreset !== 'custom'}
                  minDate={businessStartDate}
                  maxDate={todayDate}
                  onChange={(date) => setCustomEndDate(date)}
                />
              </div>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeSalesChart}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeSalesChart((e.target as HTMLInputElement).checked)}
                />
                <span>Gráfico de ventas en general</span>
              </label>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeCategoryChart}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeCategoryChart((e.target as HTMLInputElement).checked)}
                />
                <span>Gráfico de ventas por categoría</span>
              </label>
            </div>

            <div className="export-section">
              <div className="export-section-header">
                <span>Tablas de detalle</span>
              </div>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeTopSelling}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeTopSelling((e.target as HTMLInputElement).checked)}
                />
                <span>Productos más vendidos</span>
              </label>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeLeastSelling}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeLeastSelling((e.target as HTMLInputElement).checked)}
                />
                <span>Productos menos vendidos</span>
              </label>
              <label className="export-check-item">
                <Checkbox
                  touchTarget="none"
                  checked={includeNewProducts}
                  disabled={isGenerating}
                  onChange={(e) => setIncludeNewProducts((e.target as HTMLInputElement).checked)}
                />
                <span>Nuevos productos</span>
              </label>
            </div>
            {isGenerating && (
              <div className="export-loading">
                <CircularProgress indeterminate style={{ width: 24, height: 24 }} />
                <span>Calculando métricas de ventas...</span>
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="bulk-modal-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div slot="actions">
        <Button variant="text" onClick={onClose} disabled={isGenerating}>
          Cancelar
        </Button>
        {mode === 'excel' && (
          <Button variant="filled" onClick={handleExportExcel} disabled={products.length === 0}>
            Descargar Excel
          </Button>
        )}
        {mode === 'customer-pdf' && (
          <Button
            variant="filled"
            onClick={handleExportCustomerPdf}
            disabled={isGenerating || filteredCatalog.length === 0}
          >
            {isGenerating ? 'Generando...' : 'Generar PDF Catálogo'}
          </Button>
        )}
        {mode === 'seller-pdf' && (
          <Button
            variant="filled"
            onClick={handleExportSellerPdf}
            disabled={isGenerating || !hasAnySellerSection}
          >
            {isGenerating ? 'Generando...' : 'Generar PDF Seller'}
          </Button>
        )}
      </div>
    </>
  );
};

export const ExportModal = ({
  open,
  slug,
  businessName,
  businessLogoUrl,
  businessCreatedAt,
  categories,
  products = [],
  defaultMode,
  allowedModes,
  onClose,
}: ExportModalProps) => {
  if (!open) return null;

  return (
    <Dialog open={open} onClose={onClose}>
      <ExportModalBody
        key={slug}
        slug={slug}
        businessName={businessName}
        businessLogoUrl={businessLogoUrl}
        businessCreatedAt={businessCreatedAt}
        categories={categories}
        products={products}
        defaultMode={defaultMode}
        allowedModes={allowedModes}
        onClose={onClose}
      />
    </Dialog>
  );
};
