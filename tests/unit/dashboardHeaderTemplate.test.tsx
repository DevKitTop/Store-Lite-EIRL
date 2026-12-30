// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { DashboardHeader } from '@/app/[slug]/(app)/dashboard/components/DashboardHeader';
import { ProtectedDataBanner } from '@/app/[slug]/(app)/dashboard/components/ProtectedDataBanner';
import type { BusinessEntitlements } from '@/core/entitlements/plans';

vi.mock('@/app/[slug]/(app)/dashboard/components/NotificationBell', () => ({
  NotificationBell: () => <button type="button" aria-label="Notificaciones" />,
}));

vi.mock('@/shared/utils/url', () => ({
  getBusinessPath: (slug: string) => `/${slug}`,
}));

const entitlements: BusinessEntitlements = {
  plan: 'lite_plus',
  isActive: true,
  maxProducts: 600,
  maxCategories: 7,
} as BusinessEntitlements;

describe('dashboard header and protected banner template (T2)', () => {
  it('renders business identity, domain, action buttons, and copies store link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <DashboardHeader
        businessName="EA Tech Solutions"
        businessId="biz_1"
        businessSlug="eatech"
        logoUrl={null}
        entitlements={entitlements}
      />,
    );

    expect(screen.getByRole('heading', { name: 'EA Tech Solutions' })).toBeDefined();
    expect(screen.getByText('Lite Plus')).toBeDefined();
    expect(screen.getByText('Activo')).toBeDefined();
    expect(screen.getByText('eatech.storelite.app')).toBeDefined();

    const viewStore = screen.getByRole('link', { name: /Ver mi tienda/i });
    expect(viewStore.getAttribute('href')).toBe('/eatech');

    const addProduct = screen.getByRole('link', { name: /Añadir producto/i });
    expect(addProduct.getAttribute('href')).toBe('/eatech/storage');

    const copyBtn = screen.getByRole('button', { name: /Copiar link/i });
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Copiado/i)).toBeDefined();
  });

  it('renders ProtectedDataBanner and dismisses on close click', () => {
    render(<ProtectedDataBanner />);

    expect(screen.getByRole('status')).toBeDefined();
    expect(screen.getByText(/Datos del negocio protegidos\./i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('uses only tokenized colors in DashboardHeader.module.css', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/DashboardHeader.module.css'),
      'utf8',
    );
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
