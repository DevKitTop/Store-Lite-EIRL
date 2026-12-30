// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { EarningsStats } from '@/app/[slug]/(app)/dashboard/components/EarningsStats';
import { PenaltyInfoCard } from '@/app/[slug]/(app)/dashboard/components/PenaltyInfoCard';
import { PlanStatusBar } from '@/app/[slug]/(app)/dashboard/components/PlanStatusBar';
import type { BusinessEntitlements } from '@/core/entitlements/plans';

const entitlements: BusinessEntitlements = {
  plan: 'lite_plus',
  isActive: true,
  maxProducts: 600,
  maxCategories: 7,
} as BusinessEntitlements;

const earningsData = {
  daily: {
    label: 'Hoy',
    amount: 'S/ 462.68',
    percentage: 10,
    isPositive: true,
    color: 'blue' as const,
  },
  weekly: {
    label: 'Semanal',
    amount: 'S/ 2,669.69',
    percentage: 15,
    isPositive: true,
    color: 'green' as const,
  },
  monthly: {
    label: 'Mensual',
    amount: 'S/ 5,100.00',
    percentage: 12,
    isPositive: true,
    color: 'purple' as const,
  },
};

describe('dashboard Ventas, Mi Plan, and Multas template (T5)', () => {
  it('renders EarningsStats with Hoy/Semana/Mes toggle and excludes fake profit margin', () => {
    render(<EarningsStats data={earningsData} />);

    expect(screen.getByRole('heading', { name: 'Ventas' })).toBeDefined();
    expect(screen.getByText('S/ 2,669.69')).toBeDefined();
    expect(screen.queryByText(/Ganancia estimada/i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Hoy' }));
    expect(screen.getByText('S/ 462.68')).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: 'Mes' }));
    expect(screen.getByText('S/ 5,100.00')).toBeDefined();
  });

  it('renders PlanStatusBar with progress bars and over-limit indicator', () => {
    render(
      <PlanStatusBar
        entitlements={entitlements}
        currentProducts={169}
        currentCategories={16}
        planStartDate="2026-11-27T00:00:00.000Z"
        planEndDate="2026-12-27T00:00:00.000Z"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Mi plan' })).toBeDefined();
    expect(screen.getByText('Lite Plus')).toBeDefined();
    expect(screen.getByText('169 de 600')).toBeDefined();
    expect(screen.getByText(/16 de 7 · te pasaste/)).toBeDefined();
  });

  it('renders PenaltyInfoCard with real active count and link to penalties page', () => {
    const { rerender } = render(<PenaltyInfoCard businessSlug="eatech" activePenaltiesCount={0} />);

    expect(screen.getByText('Sin multas activas')).toBeDefined();
    expect(screen.getByRole('link', { name: /Ver reglas y estado/i }).getAttribute('href')).toBe(
      '/eatech/dashboard/penalties',
    );

    rerender(<PenaltyInfoCard businessSlug="eatech" activePenaltiesCount={2} />);
    expect(screen.getByText('2 multas pendientes')).toBeDefined();
  });

  it('uses only tokenized colors in T5 CSS modules', () => {
    const cssFiles = [
      readFileSync(
        resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/EarningsStats.module.css'),
        'utf8',
      ),
      readFileSync(
        resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/PlanStatusBar.module.css'),
        'utf8',
      ),
      readFileSync(
        resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/PenaltyInfoCard.module.css'),
        'utf8',
      ),
    ];
    for (const css of cssFiles) {
      expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});
