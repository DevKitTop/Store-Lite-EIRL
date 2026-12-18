import type { SellerExportReport } from '../actions/exportReport';
import type { Product } from '../data';
import { formatPrice, parsePriceValue } from './currency';

export interface CustomerCatalogFilterOptions {
  categories: string[];
  onlyInStock: boolean;
  statusMode: 'published' | 'both';
}

export interface SellerReportOptions {
  includeSalesChart: boolean;
  includeCategoryChart: boolean;
  includeTopSelling: boolean;
  includeLeastSelling: boolean;
  includeNewProducts: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed;
  }
  return null;
}

/**
 * Filters products for the customer-facing PDF catalog.
 */
export function filterCatalogProducts(
  products: Product[],
  options: CustomerCatalogFilterOptions,
): Product[] {
  const allowedCategories = new Set(options.categories.map((c) => c.trim()));

  return products.filter((product) => {
    if (options.statusMode === 'published' && product.status !== 'ACTIVO') {
      return false;
    }
    if (options.onlyInStock && product.stock <= 0) {
      return false;
    }
    if (allowedCategories.size > 0 && !allowedCategories.has(product.category || 'Sin categoría')) {
      return false;
    }
    return true;
  });
}

function wrapPrintDocument(title: string, styles: string, body: string): string {
  const baseTag =
    typeof window !== 'undefined' && window.location?.origin
      ? `<base href="${escapeHtml(window.location.origin)}/" />`
      : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  ${baseTag}
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 24px;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      color: #181c20;
      background: #ffffff;
    }
    @media print {
      body { padding: 12px; }
      .no-print { display: none !important; }
    }
    .print-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #dde3ea;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .print-title { margin: 0; font-size: 22px; font-weight: 700; }
    .print-subtitle { margin: 4px 0 0; font-size: 12px; color: #565d63; }
    ${styles}
  </style>
</head>
<body>
  ${body}
</body>
</html>`;
}

/**
 * Builds printable HTML for the customer catalog PDF.
 */
export function buildCustomerCatalogHtml(params: {
  businessName: string;
  businessLogoUrl?: string | null;
  currencySymbol: string;
  selectedCategories?: string[];
  products: Product[];
}): string {
  const { businessName, businessLogoUrl, currencySymbol, selectedCategories, products } = params;
  const dateLabel = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  const safeLogo = sanitizeImageUrl(businessLogoUrl);

  const grouped = new Map<string, Product[]>();
  for (const cat of selectedCategories ?? []) {
    const trimmed = cat.trim();
    if (trimmed && !grouped.has(trimmed)) {
      grouped.set(trimmed, []);
    }
  }

  for (const product of products) {
    const category = product.category?.trim() || 'Sin categoría';
    const list = grouped.get(category) ?? [];
    list.push(product);
    grouped.set(category, list);
  }

  const sortedCategories = [...grouped.keys()].sort((a, b) => a.localeCompare(b, 'es'));

  const categorySections = sortedCategories
    .map((category) => {
      const items = grouped.get(category) ?? [];
      if (items.length === 0) {
        return `<section class="catalog-category-group">
          <h2 class="catalog-category-heading">${escapeHtml(category)} <span>(0)</span></h2>
          <p class="catalog-empty-category">Sin productos en esta categoría.</p>
        </section>`;
      }

      const rows = items
        .map((product) => {
          const safeImage = sanitizeImageUrl(product.image);
          const priceValue = parsePriceValue(product.price);
          const offerValue = product.secondPrice ? parsePriceValue(product.secondPrice) : 0;
          const hasOffer = offerValue > 0 && offerValue < priceValue;
          const mainPrice = formatPrice(hasOffer ? offerValue : priceValue, currencySymbol);
          const oldPrice = hasOffer ? formatPrice(priceValue, currencySymbol) : null;
          const stockLabel = product.stock > 0 ? `Stock: ${product.stock} u.` : 'Stock: Agotado';
          const stockClass = product.stock > 0 ? 'catalog-stock' : 'catalog-stock is-out';

          return `<article class="catalog-row">
            <div class="catalog-thumb">
              ${safeImage ? `<img src="${escapeHtml(safeImage)}" alt="${escapeHtml(product.name)}" />` : '<span class="catalog-no-img">Sin imagen</span>'}
            </div>
            <div class="catalog-info">
              <div class="catalog-row-top">
                <h3 class="catalog-name">${escapeHtml(product.name)}</h3>
                <span class="${stockClass}">${escapeHtml(stockLabel)}</span>
              </div>
              ${product.description ? `<p class="catalog-desc">${escapeHtml(product.description)}</p>` : ''}
            </div>
            <div class="catalog-price-col">
              <span class="catalog-price">${escapeHtml(mainPrice)}</span>
              ${oldPrice ? `<span class="catalog-old-price">${escapeHtml(oldPrice)}</span>` : ''}
            </div>
          </article>`;
        })
        .join('');

      return `<section class="catalog-category-group">
        <h2 class="catalog-category-heading">${escapeHtml(category)} <span>(${items.length})</span></h2>
        <div class="catalog-list">${rows}</div>
      </section>`;
    })
    .join('');

  const styles = `
    .catalog-header-brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .catalog-brand-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .catalog-logo {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      object-fit: cover;
      border: 1px solid #dde3ea;
    }
    .catalog-divider {
      border: 0;
      border-top: 2px solid #dde3ea;
      margin: 12px 0 20px;
    }
    .catalog-category-group { margin-bottom: 22px; }
    .catalog-category-heading {
      margin: 0 0 10px;
      font-size: 15px;
      font-weight: 700;
      color: #216487;
      border-bottom: 1px solid #e6ebf1;
      padding-bottom: 4px;
    }
    .catalog-category-heading span { font-size: 12px; font-weight: 500; color: #565d63; }
    .catalog-empty-category { margin: 0; font-size: 12px; color: #565d63; font-style: italic; }
    .catalog-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .catalog-row {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 10px 12px;
      border: 1px solid #dde3ea;
      border-radius: 12px;
      break-inside: avoid;
      background: #fff;
    }
    .catalog-thumb {
      width: 84px;
      height: 84px;
      border-radius: 10px;
      background: #f0f4f9;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }
    .catalog-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .catalog-no-img { font-size: 10px; color: #565d63; text-align: center; }
    .catalog-info { flex: 1; min-width: 0; }
    .catalog-row-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .catalog-name { margin: 0; font-size: 14px; font-weight: 700; color: #181c20; }
    .catalog-stock {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e6f4ea;
      color: #0f6b3a;
    }
    .catalog-stock.is-out { background: #ffe3df; color: #93000a; }
    .catalog-desc { margin: 4px 0 0; font-size: 11.5px; color: #565d63; line-height: 1.4; }
    .catalog-price-col {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      flex-shrink: 0;
    }
    .catalog-price { font-size: 16px; font-weight: 700; color: #181c20; }
    .catalog-old-price { font-size: 11px; color: #565d63; text-decoration: line-through; }
  `;

  const body = `
    <header class="catalog-header-brand">
      <div class="catalog-brand-left">
        ${safeLogo ? `<img class="catalog-logo" src="${escapeHtml(safeLogo)}" alt="${escapeHtml(businessName)}" />` : ''}
        <div>
          <h1 class="print-title">${escapeHtml(businessName)}</h1>
          <p class="print-subtitle">Catálogo de productos · ${products.length} productos</p>
        </div>
      </div>
      <p class="print-subtitle">Generado: ${escapeHtml(dateLabel)}</p>
    </header>
    <hr class="catalog-divider" />
    ${categorySections}
  `;

  return wrapPrintDocument(`${businessName} — Catálogo`, styles, body);
}

function buildBarChartSvg(
  points: { label: string; value: number }[],
  ariaLabel: string,
  emptyMessage: string,
): string {
  const width = 680;
  const height = 180;
  const padLeft = 42;
  const padRight = 24;
  const padBottom = 28;
  const padTop = 18;
  const chartHeight = height - padBottom - padTop;
  const maxVal = points.length > 0 ? Math.max(1, ...points.map((p) => p.value)) : 10;
  const midVal = Math.round(maxVal / 2);

  const yAxis = `
    <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${height - padBottom}" stroke="#c1c7ce" />
    <line x1="${padLeft}" y1="${height - padBottom}" x2="${width - padRight}" y2="${height - padBottom}" stroke="#c1c7ce" />
    <text x="${padLeft - 6}" y="${padTop + 4}" text-anchor="end" font-size="9" fill="#565d63">${maxVal}</text>
    <text x="${padLeft - 6}" y="${padTop + Math.round(chartHeight / 2) + 3}" text-anchor="end" font-size="9" fill="#565d63">${midVal}</text>
    <text x="${padLeft - 6}" y="${height - padBottom + 3}" text-anchor="end" font-size="9" fill="#565d63">0</text>
  `;

  if (points.length === 0) {
    const emptyLabels = ['Sin datos', '0 u.'];
    const xTicks = emptyLabels
      .map((lbl, idx) => {
        const x = padLeft + Math.round(((width - padLeft - padRight) / 3) * (idx + 1));
        return `<text x="${x}" y="${height - 10}" text-anchor="middle" font-size="9" fill="#565d63">${escapeHtml(lbl)}</text>`;
      })
      .join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="180" role="img" aria-label="${escapeHtml(ariaLabel)}">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="8" fill="#f6fafe" stroke="#dde3ea" />
      ${yAxis}
      ${xTicks}
    </svg>
    <p class="empty-note">${escapeHtml(emptyMessage)}</p>`;
  }

  const step = (width - padLeft - padRight) / points.length;
  const barWidth = Math.max(12, Math.min(40, step * 0.6));

  const bars = points
    .map((point, index) => {
      const barHeight = Math.max(4, Math.round((point.value / maxVal) * chartHeight));
      const x = Math.round(padLeft + index * step + (step - barWidth) / 2);
      const y = height - padBottom - barHeight;
      const shortLabel = point.label.slice(0, 12);

      return `<g>
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="#216487" />
        <text x="${x + barWidth / 2}" y="${y - 4}" text-anchor="middle" font-size="10" fill="#181c20">${point.value}</text>
        <text x="${x + barWidth / 2}" y="${height - 10}" text-anchor="middle" font-size="9" fill="#565d63">${escapeHtml(shortLabel)}</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="180" role="img" aria-label="${escapeHtml(ariaLabel)}">
    ${yAxis}
    ${bars}
  </svg>`;
}

function buildTableSection(title: string, headers: string[], rows: string[][]): string {
  if (rows.length === 0) {
    return `<section class="report-section"><h2>${escapeHtml(title)}</h2><p class="empty-note">Sin datos para mostrar.</p></section>`;
  }

  const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const bodyHtml = rows
    .map((cells) => {
      const cellsHtml = cells.map((c) => `<td>${escapeHtml(c)}</td>`).join('');
      return `<tr>${cellsHtml}</tr>`;
    })
    .join('');

  return `<section class="report-section">
    <h2>${escapeHtml(title)}</h2>
    <table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>
  </section>`;
}

/**
 * Builds printable HTML for the seller analytics PDF report.
 */
export function buildSellerReportHtml(params: {
  businessName: string;
  report: SellerExportReport;
  options: SellerReportOptions;
}): string {
  const { businessName, report, options } = params;
  const dateLabel = new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(report.generatedAt));

  const styles = `
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi-card {
      padding: 10px 12px;
      border: 1px solid #dde3ea;
      border-radius: 10px;
      background: #f6fafe;
    }
    .kpi-label { font-size: 11px; color: #565d63; }
    .kpi-val { font-size: 20px; font-weight: 700; margin-top: 2px; }
    .report-section { margin-top: 18px; break-inside: avoid; }
    .report-section h2 { margin: 0 0 8px; font-size: 15px; color: #216487; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 6px 8px; border-bottom: 1px solid #dde3ea; text-align: left; }
    th { background: #f0f4f9; font-weight: 600; color: #565d63; }
    .empty-note { font-size: 12px; color: #565d63; margin: 4px 0; }
  `;

  const sections: string[] = [];

  if (options.includeSalesChart) {
    const chartHtml = buildBarChartSvg(
      report.salesByDate.map((p) => ({ label: p.date.slice(5), value: p.unitsSold })),
      'Ventas por fecha',
      'Sin ventas registradas en el período seleccionado.',
    );
    sections.push(
      `<section class="report-section"><h2>Ventas por fecha (${escapeHtml(report.periodLabel)})</h2>${chartHtml}</section>`,
    );
  }

  if (options.includeCategoryChart) {
    const categoryChartHtml = buildBarChartSvg(
      report.salesByCategory.map((p) => ({ label: p.category, value: p.unitsSold })),
      'Ventas por categoría',
      'Sin ventas por categoría registradas en el período seleccionado.',
    );
    sections.push(
      `<section class="report-section"><h2>Ventas por categoría (${escapeHtml(report.periodLabel)})</h2>${categoryChartHtml}</section>`,
    );
  }

  if (options.includeTopSelling) {
    sections.push(
      buildTableSection(
        'Productos más vendidos',
        ['Producto', 'Unidades vendidas', 'Stock actual'],
        report.topSelling.map((item) => [item.title, String(item.unitsSold), String(item.stock)]),
      ),
    );
  }

  if (options.includeLeastSelling) {
    sections.push(
      buildTableSection(
        'Productos menos vendidos',
        ['Producto', 'Unidades vendidas', 'Stock actual'],
        report.leastSelling.map((item) => [item.title, String(item.unitsSold), String(item.stock)]),
      ),
    );
  }

  if (options.includeNewProducts) {
    sections.push(
      buildTableSection(
        'Nuevos productos',
        ['Producto', 'Stock actual', 'Fecha de creación'],
        report.newProducts.map((item) => [
          item.title,
          String(item.stock),
          item.createdAt.slice(0, 10),
        ]),
      ),
    );
  }

  const body = `
    <header class="print-header">
      <div>
        <h1 class="print-title">${escapeHtml(businessName)} — Reporte del Seller</h1>
        <p class="print-subtitle">${escapeHtml(report.periodLabel)} · Generado el ${escapeHtml(dateLabel)}</p>
      </div>
    </header>
    <section class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Productos</div><div class="kpi-val">${report.summary.totalProducts}</div></div>
      <div class="kpi-card"><div class="kpi-label">Activos</div><div class="kpi-val">${report.summary.activeProducts}</div></div>
      <div class="kpi-card"><div class="kpi-label">Stock total</div><div class="kpi-val">${report.summary.totalStock}</div></div>
      <div class="kpi-card"><div class="kpi-label">Unidades vendidas</div><div class="kpi-val">${report.summary.totalUnitsSold}</div></div>
    </section>
    ${sections.join('')}
  `;

  return wrapPrintDocument(`${businessName} — Reporte del Seller`, styles, body);
}

function waitForPopupImages(popup: Window, timeoutMs = 3000): Promise<void> {
  const images = Array.from(popup.document.images);
  if (images.length === 0) return Promise.resolve();

  const pending = images
    .filter((img) => !img.complete)
    .map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        }),
    );

  if (pending.length === 0) return Promise.resolve();

  return Promise.race([
    Promise.all(pending).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Opens a printable view, waits for images to load, and triggers print-to-PDF.
 */
export async function openPrintDocument(html: string): Promise<boolean> {
  const popup = window.open('', '_blank', 'width=960,height=720');
  if (!popup) return false;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();

  await waitForPopupImages(popup);
  popup.focus();
  popup.print();
  return true;
}
