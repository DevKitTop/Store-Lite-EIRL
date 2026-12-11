import type { Product } from '@/features/storage/data';
import { buildStorageWorkbook } from '@/features/storage/utils/exportExcel';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

const sampleProducts: Product[] = [
  {
    id: 'p-1',
    externalCode: 'SKU-01',
    name: 'Camisa Lino',
    category: 'Ropa',
    stock: 10,
    price: '50.00',
    secondPrice: '40.00',
    currency: 'PEN',
    status: 'ACTIVO',
    image: 'https://example.com/camisa.jpg',
    brand: 'Marca A',
    description: 'Camisa fresca',
  },
  {
    id: 'p-2',
    name: '=HYPERLINK("http://evil.com","Pantalón")',
    category: 'Ropa',
    stock: 5,
    price: '80.00',
    currency: 'PEN',
    status: 'NO ACTIVO',
    image: '',
  },
  {
    id: 'p-3',
    name: 'Zapatilla Urbana: Edición Especial / 2026 [Nueva]',
    category: 'Calzado Deportivo Muy Largo Para Probar Limite',
    stock: 4,
    price: '120.00',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
  },
];

describe('buildStorageWorkbook', () => {
  it('creates a Resumen sheet with inventory totals and one sheet per category', () => {
    const wb = buildStorageWorkbook(sampleProducts);

    expect(wb.SheetNames[0]).toBe('Resumen');
    expect(wb.SheetNames).toHaveLength(3);

    const resumenRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Resumen']);
    expect(resumenRows).toEqual([
      {
        Categoría: 'Calzado Deportivo Muy Largo Para Probar Limite',
        'N° de productos': 1,
        'Stock total': 4,
        'Valor de inventario': 480,
      },
      {
        Categoría: 'Ropa',
        'N° de productos': 2,
        'Stock total': 15,
        'Valor de inventario': 900,
      },
      {
        Categoría: 'TOTAL',
        'N° de productos': 3,
        'Stock total': 19,
        'Valor de inventario': 1380,
      },
    ]);

    const ropaRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Ropa']);
    expect(ropaRows).toHaveLength(2);
    expect(ropaRows[0]).toMatchObject({
      Código: 'SKU-01',
      Nombre: 'Camisa Lino',
      Categoría: 'Ropa',
      Precio: 50,
      'Precio de Oferta': 40,
      Stock: 15 - 5,
      Estado: 'ACTIVO',
    });
  });

  it('sanitizes sheet names to <= 31 valid chars and neutralizes formula-like cell strings', () => {
    const wb = buildStorageWorkbook(sampleProducts);

    for (const name of wb.SheetNames) {
      expect(name.length).toBeLessThanOrEqual(31);
      expect(name).not.toMatch(/[:\\/?*[\]]/);
    }

    const ropaRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Ropa']);
    expect(String(ropaRows[1].Nombre)).toMatch(/^'/);
  });
});
