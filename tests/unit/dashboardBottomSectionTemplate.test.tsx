// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { InventoryAlerts } from '@/app/[slug]/(app)/dashboard/components/InventoryAlerts';
import { MarketInsights } from '@/app/[slug]/(app)/dashboard/components/MarketInsights';

describe('dashboard Lo que más vendes and Productos por reponer template (T6)', () => {
  it('renders MarketInsights ranking, category chips, liked tip, and Unidades/Ingresos toggle', () => {
    render(
      <MarketInsights
        topProducts={[
          {
            name: 'Girl 3',
            count: 8,
            progress: 100,
            revenueAmount: 400,
            revenueLabel: 'S/ 400.00',
          },
          {
            name: 'MSI Placas Base Mod-63',
            count: 2,
            progress: 25,
            revenueAmount: 925.36,
            revenueLabel: 'S/ 925.36',
          },
        ]}
        topCategories={[{ name: 'Girl', count: 9, progress: 100 }]}
        topLiked={[{ id: 'p1', title: 'Girl 2', stars: 5 }]}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Lo que más vendes' })).toBeDefined();
    expect(screen.getByText('#1')).toBeDefined();
    expect(screen.getByText('Girl 3')).toBeDefined();
    expect(screen.getByText('8 ventas')).toBeDefined();
    expect(screen.getByText('S/ 400.00')).toBeDefined();
    expect(screen.getByText('Girl')).toBeDefined();
    expect(screen.getByText(/Girl 2/)).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: 'Ingresos' }));
    expect(screen.getByRole('tab', { name: 'Ingresos' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    const rankItems = screen.getAllByText(/^#\d+$/);
    expect(rankItems[0].parentElement?.textContent).toContain('MSI Placas Base Mod-63');
  });

  it('renders InventoryAlerts with Agotados, Stock bajo, and + Reponer links', () => {
    render(
      <InventoryAlerts
        businessSlug="eatech"
        outOfStockCount={4}
        lowStockCount={43}
        outOfStock={[{ id: 'o1', title: 'producto 1' }]}
        lowStock={[{ id: 'l1', title: 'Gigabyte Placas Base', stock: 5 }]}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Productos por reponer' })).toBeDefined();
    expect(screen.getByText('Agotados · 4')).toBeDefined();
    expect(screen.getByText('Stock bajo · 43')).toBeDefined();
    expect(screen.getByText('producto 1')).toBeDefined();
    expect(screen.getByText('Agotado')).toBeDefined();
    expect(screen.getByText('Quedan 5')).toBeDefined();
    expect(screen.getByRole('link', { name: /Ver lista de compra/i }).getAttribute('href')).toBe(
      '/eatech/storage?quickView=out-of-stock',
    );
    const reponerLinks = screen.getAllByRole('link', { name: '+ Reponer' });
    expect(reponerLinks[0].getAttribute('href')).toBe('/eatech/storage?search=producto%201');
    expect(reponerLinks[1].getAttribute('href')).toBe(
      '/eatech/storage?search=Gigabyte%20Placas%20Base',
    );
  });

  it('uses only tokenized colors in T6 CSS modules', () => {
    const marketCss = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/MarketInsights.module.css'),
      'utf8',
    );
    const invCss = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/InventoryAlerts.module.css'),
      'utf8',
    );
    expect(marketCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(invCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
