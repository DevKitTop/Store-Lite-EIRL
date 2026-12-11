import type { SellerExportReport } from '@/features/storage/actions/exportReport';
import type { Product } from '@/features/storage/data';
import {
  buildCustomerCatalogHtml,
  buildSellerReportHtml,
  filterCatalogProducts,
} from '@/features/storage/utils/exportPdf';
import { describe, expect, it } from 'vitest';

const products: Product[] = [
  {
    id: 'p-1',
    name: 'Camisa <script>alert(1)</script>',
    category: 'Ropa',
    stock: 10,
    price: '50.00',
    secondPrice: '39.90',
    currency: 'PEN',
    status: 'ACTIVO',
    image: 'https://example.com/camisa.jpg',
  },
  {
    id: 'p-2',
    name: 'Pantalón Agotado',
    category: 'Ropa',
    stock: 0,
    price: '80.00',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
  },
  {
    id: 'p-3',
    name: 'Zapatilla Borrador',
    category: 'Calzado',
    stock: 4,
    price: '120.00',
    currency: 'PEN',
    status: 'NO ACTIVO',
    image: '',
  },
];

describe('storageExportPdf', () => {
  it('filters customer catalog by categories, stock, and status', () => {
    const publishedInStock = filterCatalogProducts(products, {
      categories: ['Ropa', 'Calzado'],
      onlyInStock: true,
      statusMode: 'published',
    });
    expect(publishedInStock.map((p) => p.id)).toEqual(['p-1']);

    const bothAnyStock = filterCatalogProducts(products, {
      categories: ['Calzado'],
      onlyInStock: false,
      statusMode: 'both',
    });
    expect(bothAnyStock.map((p) => p.id)).toEqual(['p-3']);
  });

  it('escapes HTML in customer catalog, groups by category including 0-product ones, and renders logo, hr, stock, and time', () => {
    const html = buildCustomerCatalogHtml({
      businessName: 'Store Girl',
      businessLogoUrl: 'https://example.com/logo.png',
      currencySymbol: 'S/',
      selectedCategories: ['Ropa', 'Calzado', 'Accesorios'],
      products: [{ ...products[0], description: 'Camisa fresca de verano' }, products[2]],
    });

    expect(html).toContain('Store Girl');
    expect(html).toContain('https://example.com/logo.png');
    expect(html).toContain('<hr');
    expect(html).toContain('catalog-category-heading');
    expect(html).toContain('Ropa');
    expect(html).toContain('Calzado');
    expect(html).toContain('Accesorios <span>(0)</span>');
    expect(html).toContain('Sin productos en esta categoría.');
    expect(html).toContain('Stock: 10 u.');
    expect(html).toContain('Camisa fresca de verano');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('S/ 39.90');
  });

  it('renders seller report with optional general and category SVG sales charts', () => {
    const report: SellerExportReport = {
      generatedAt: '2026-12-10T15:00:00.000Z',
      periodLabel: 'Últimos 30 días',
      summary: {
        totalProducts: 3,
        activeProducts: 2,
        totalStock: 14,
        totalUnitsSold: 6,
        totalSalesEvents: 2,
      },
      salesByDate: [
        { date: '2026-12-08', unitsSold: 4, salesCount: 1 },
        { date: '2026-12-10', unitsSold: 2, salesCount: 1 },
      ],
      salesByCategory: [{ category: 'Ropa', unitsSold: 6 }],
      topSelling: [{ productId: 'p-1', title: 'Camisa', stock: 10, unitsSold: 6 }],
      leastSelling: [{ productId: 'p-3', title: 'Zapatilla', stock: 4, unitsSold: 0 }],
      newProducts: [
        { productId: 'p-3', title: 'Zapatilla', stock: 4, createdAt: '2026-12-10T10:00:00.000Z' },
      ],
    };

    const fullHtml = buildSellerReportHtml({
      businessName: 'Store Girl',
      report,
      options: {
        includeSalesChart: true,
        includeCategoryChart: true,
        includeTopSelling: true,
        includeLeastSelling: true,
        includeNewProducts: true,
      },
    });

    expect(fullHtml).toContain('<svg');
    expect(fullHtml).toContain('Ventas por categoría');
    expect(fullHtml).toContain('Productos más vendidos');
    expect(fullHtml).toContain('Productos menos vendidos');
    expect(fullHtml).toContain('Nuevos productos');

    const minimalHtml = buildSellerReportHtml({
      businessName: 'Store Girl',
      report,
      options: {
        includeSalesChart: false,
        includeCategoryChart: false,
        includeTopSelling: true,
        includeLeastSelling: false,
        includeNewProducts: false,
      },
    });

    expect(minimalHtml).not.toContain('<svg');
    expect(minimalHtml).not.toContain('Ventas por categoría');
    expect(minimalHtml).toContain('Productos más vendidos');
    expect(minimalHtml).not.toContain('Productos menos vendidos');
    expect(minimalHtml).not.toContain('Nuevos productos');

    const emptySalesHtml = buildSellerReportHtml({
      businessName: 'Store Girl',
      report: { ...report, salesByDate: [], salesByCategory: [] },
      options: {
        includeSalesChart: true,
        includeCategoryChart: false,
        includeTopSelling: false,
        includeLeastSelling: false,
        includeNewProducts: false,
      },
    });
    expect(emptySalesHtml).toContain('<svg');
    expect(emptySalesHtml).toContain('Sin ventas registradas en el período seleccionado.');
  });
});
