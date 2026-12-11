import * as XLSX from 'xlsx';
import type { Product } from '../data';
import { parsePriceValue } from './currency';

const MAX_SHEET_NAME_LENGTH = 31;
const INVALID_SHEET_CHARS = /[:\\/?*[\]]/g;
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function sanitizeCellString(value: string | null | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  return FORMULA_PREFIX.test(trimmed) ? `'${trimmed}` : trimmed;
}

function getUniqueSheetName(rawName: string, usedNames: Set<string>): string {
  const cleaned = rawName.replace(INVALID_SHEET_CHARS, '-').trim() || 'Categoría';
  let candidate = cleaned.slice(0, MAX_SHEET_NAME_LENGTH);
  let suffix = 2;

  while (usedNames.has(candidate.toLowerCase())) {
    const tag = ` (${suffix})`;
    candidate = `${cleaned.slice(0, MAX_SHEET_NAME_LENGTH - tag.length)}${tag}`;
    suffix += 1;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function toProductRow(product: Product) {
  const code =
    product.externalCode?.trim() ||
    (typeof product.metadata?.sku === 'string' ? product.metadata.sku.trim() : '') ||
    product.id;

  const price = parsePriceValue(product.price);
  const secondPrice = product.secondPrice ? parsePriceValue(product.secondPrice) : '';

  return {
    Código: sanitizeCellString(code),
    Nombre: sanitizeCellString(product.name),
    Categoría: sanitizeCellString(product.category || 'Sin categoría'),
    Precio: price,
    'Precio de Oferta': secondPrice,
    Stock: product.stock,
    Estado: sanitizeCellString(product.status),
    Marca: sanitizeCellString(product.brand),
    Etiquetas: sanitizeCellString(product.tags?.join(', ')),
    'Estado de Venta': sanitizeCellString(product.saleStatus),
    Envío: sanitizeCellString(product.shippingInfo),
    Descripción: sanitizeCellString(product.description),
    Imagen: sanitizeCellString(product.image),
    'SEO Título': sanitizeCellString(product.seoTitle),
    'SEO Descripción': sanitizeCellString(product.seoDescription),
  };
}

/**
 * Builds an Excel workbook with a `Resumen` inventory sheet plus one sheet per category.
 */
export function buildStorageWorkbook(products: Product[]): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  const grouped = new Map<string, Product[]>();

  for (const product of products) {
    const category = product.category?.trim() || 'Sin categoría';
    const list = grouped.get(category) ?? [];
    list.push(product);
    grouped.set(category, list);
  }

  const sortedCategories = [...grouped.keys()].sort((a, b) => a.localeCompare(b, 'es'));

  let totalProducts = 0;
  let totalStock = 0;
  let totalValue = 0;

  const resumenRows = sortedCategories.map((category) => {
    const items = grouped.get(category) ?? [];
    const categoryStock = items.reduce((sum, item) => sum + Math.max(0, item.stock), 0);
    const categoryValue = items.reduce(
      (sum, item) => sum + Math.max(0, item.stock) * parsePriceValue(item.price),
      0,
    );

    totalProducts += items.length;
    totalStock += categoryStock;
    totalValue += categoryValue;

    return {
      Categoría: sanitizeCellString(category),
      'N° de productos': items.length,
      'Stock total': categoryStock,
      'Valor de inventario': Number(categoryValue.toFixed(2)),
    };
  });

  resumenRows.push({
    Categoría: 'TOTAL',
    'N° de productos': totalProducts,
    'Stock total': totalStock,
    'Valor de inventario': Number(totalValue.toFixed(2)),
  });

  const resumenSheet = XLSX.utils.json_to_sheet(resumenRows);
  XLSX.utils.book_append_sheet(workbook, resumenSheet, 'Resumen');

  const usedSheetNames = new Set<string>(['resumen']);

  for (const category of sortedCategories) {
    const items = grouped.get(category) ?? [];
    const sheetName = getUniqueSheetName(category, usedSheetNames);
    const sheet = XLSX.utils.json_to_sheet(items.map(toProductRow));
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  }

  return workbook;
}

/**
 * Triggers a browser download of the multi-sheet storage Excel file.
 */
export function exportProductsToExcel(products: Product[], businessSlug: string): void {
  const workbook = buildStorageWorkbook(products);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeSlug = businessSlug.replace(/[^a-zA-Z0-9-_]/g, '_') || 'inventario';
  XLSX.writeFile(workbook, `${safeSlug}-inventario-${dateStamp}.xlsx`);
}
