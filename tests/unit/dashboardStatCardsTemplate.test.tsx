// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { StatCards } from '@/app/[slug]/(app)/dashboard/components/StatCards';

describe('dashboard KPI StatCards template (T3)', () => {
  it('renders the 4 operational KPI cards with links and alert state when orders are pending', () => {
    render(
      <StatCards
        businessSlug="eatech"
        ordersToPrepareCount={3}
        dueTodayCount={2}
        unreadMessages={3042}
        unreadChatsCount={8}
        outOfStockCount={4}
        lowStockCount={43}
        monthlySalesAmount="S/ 2,719.69"
        dailySalesAmount="S/ 462.68"
        monthlyChangePct={12}
      />,
    );

    expect(screen.getByText('Pedidos por preparar')).toBeDefined();
    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getByText('2 vencen hoy')).toBeDefined();
    expect(screen.getByRole('link', { name: /Preparar pedidos/i }).getAttribute('href')).toBe(
      '#pedidos',
    );

    expect(screen.getByText('Mensajes nuevos')).toBeDefined();
    expect(screen.getByText('3,042')).toBeDefined();
    expect(screen.getByText('en 8 chats por responder')).toBeDefined();
    expect(screen.getByRole('link', { name: /Abrir chats/i }).getAttribute('href')).toBe(
      '/eatech/chat',
    );

    expect(screen.getByText('Por reponer')).toBeDefined();
    expect(screen.getByText('47')).toBeDefined();
    expect(screen.getByText('4 agotados · 43 stock bajo')).toBeDefined();
    expect(screen.getByRole('link', { name: /Ver lista de compra/i }).getAttribute('href')).toBe(
      '/eatech/storage?quickView=out-of-stock',
    );

    expect(screen.getByText('Ventas del mes')).toBeDefined();
    expect(screen.getByText('S/ 2,719.69')).toBeDefined();
    expect(screen.getByText(/Hoy S\/ 462\.68 · ↑ 12% vs\. mes anterior/)).toBeDefined();
    expect(screen.getByRole('link', { name: /Ver ventas/i }).getAttribute('href')).toBe('#ventas');
  });

  it('uses only tokenized colors in StatCards.module.css and StatCards.tsx', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/StatCards.module.css'),
      'utf8',
    );
    const tsx = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/StatCards.tsx'),
      'utf8',
    );
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(tsx).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
