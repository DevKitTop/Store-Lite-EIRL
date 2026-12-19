// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { RecentOrders } from '@/app/[slug]/(app)/dashboard/components/RecentOrders';
import type { OrderItem } from '@/lib/types/orderStatus';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/eatech/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/app/[slug]/(app)/dashboard/components/OrderModal', () => ({
  default: ({ order }: { order: OrderItem }) => (
    <div data-testid="order-modal">{order.orderNumber}</div>
  ),
}));

vi.mock('@/features/storage/components/ExportModal', () => ({
  ExportModal: ({
    open,
    defaultMode,
    allowedModes,
  }: {
    open: boolean;
    defaultMode?: string;
    allowedModes?: string[];
  }) =>
    open ? (
      <div
        data-testid="export-modal"
        data-mode={defaultMode}
        data-allowed={allowedModes?.join(',')}
      />
    ) : null,
}));

const sampleOrder: OrderItem = {
  id: 'ord_1',
  orderNumber: 'MPV809A9',
  productId: 'prod_1',
  productTitle: 'Cooler Master Fuentes de Poder Mod-49',
  productSlug: 'cooler-master',
  productImage: null,
  amount: '775.82',
  currency: 'PEN',
  paymentMethod: 'Yape',
  status: 'paid',
  shippingAddress: null,
  shippingDistrict: 'Lima',
  shippingProvince: null,
  shippingDepartment: 'Lima',
  shippingType: 'recojo',
  shippingAgency: null,
  shippingReference: null,
  shippingPhone: null,
  buyerEmail: 'jorge@example.com',
  maskedDni: '****1234',
  ticketImageUrl: null,
  finalizationDeadline: null,
  completedAt: null,
  metadata: { customerName: 'Jorge P.', quantity: 1 },
  createdAt: '2026-12-09T17:40:00.000Z',
  businessId: 'biz_1',
};

describe('dashboard Pedidos section template (T4)', () => {
  it('renders pipeline steps, filter toolbar, Exportar button, and 6-column order row', () => {
    render(
      <RecentOrders
        orders={[sampleOrder]}
        totalPages={1}
        currentPage={1}
        currentStatus="all"
        currentSearch=""
        currentDate="all"
        businessSlug="eatech"
        pipelineCounts={{ toPay: 1, toPrepare: 3, toShipOrPickup: 2, completed: 13 }}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Pedidos' })).toBeDefined();
    expect(screen.getByText('Por pagar')).toBeDefined();
    expect(screen.getByText('Por preparar')).toBeDefined();
    expect(screen.getByText('Enviar o entregar')).toBeDefined();
    expect(screen.getByText('Finalizados')).toBeDefined();

    const exportBtn = screen.getByRole('button', { name: /Exportar/i });
    expect(exportBtn).toBeDefined();
    expect((exportBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(exportBtn);
    const modal = screen.getByTestId('export-modal');
    expect(modal.getAttribute('data-mode')).toBe('seller-pdf');
    expect(modal.getAttribute('data-allowed')).toBe('seller-pdf');
    expect(screen.getByPlaceholderText(/N\.º de pedido o cliente/i)).toBeDefined();
    expect(screen.getByText('30 días')).toBeDefined();
    expect(screen.getByText('Recojo')).toBeDefined();
    expect(screen.getByText('Urgentes')).toBeDefined();
    expect(screen.getByText('#MPV809A9')).toBeDefined();
    expect(screen.getByText('Jorge P.')).toBeDefined();
    expect(screen.getByText('Cooler Master Fuentes de Poder Mod-49')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Marcar listo/i }));
    expect(screen.getByTestId('order-modal').textContent).toBe('MPV809A9');
  });

  it('uses only tokenized colors and responsive toolbar layout in RecentOrders.module.css', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/components/RecentOrders.module.css'),
      'utf8',
    );
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).toContain('width: 156px');
    expect(css).toContain('flex: 0 1 250px');
    expect(css).toContain('@media (max-width: 1200px)');
    expect(css).toContain('@media (max-width: 768px)');
  });
});
