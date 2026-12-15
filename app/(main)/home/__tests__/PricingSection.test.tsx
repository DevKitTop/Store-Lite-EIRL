import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicLandingPromotion } from '@/features/promotions/publicPromotionResolver';

import PricingSection from '../PricingSection';

const NAVIDAD_PROMOTION: PublicLandingPromotion = {
  code: 'navidad-2026',
  name: 'Navidad 2026 — 20% Lite Pago',
  percentOff: 20,
  originalMonthlyPriceCents: 3900,
  finalMonthlyPriceCents: 3120,
  originalAnnualMonthlyPriceCents: 3250,
  finalAnnualMonthlyPriceCents: 2600,
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ promotion: null }),
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PricingSection — v3 pricing', () => {
  it('renders the #planes section and v3 heading', () => {
    const { container } = render(<PricingSection />);

    expect(container.querySelector('section[id="planes"]')).not.toBeNull();
    expect(screen.getByText('Precios simples')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Elige el espacio que tu negocio necesita/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/La misma experiencia simple de Store Lite/)).toBeInTheDocument();
    expect(screen.getByText('Crear tu cuenta no tiene costo.')).toBeInTheDocument();
    expect(screen.getByText('Primer mes gratis.')).toBeInTheDocument();
  });

  it('renders the billing toggle with monthly selected by default', () => {
    render(<PricingSection />);

    expect(screen.getByRole('button', { name: 'Mensual' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Anual' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches to annual prices and back to monthly', async () => {
    const user = userEvent.setup();
    render(<PricingSection />);

    await user.click(screen.getByRole('button', { name: 'Anual' }));
    expect(screen.getByText('S/32.5')).toBeInTheDocument();
    expect(screen.getByText('S/65.83')).toBeInTheDocument();
    expect(screen.getAllByText('/mes facturado anual')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Mensual' }));
    expect(screen.getByText('S/39')).toBeInTheDocument();
    expect(screen.getByText('S/79')).toBeInTheDocument();
    expect(screen.getAllByText('/mes')).toHaveLength(2);
  });

  it('renders real plan labels, limits and the v3 card copy', () => {
    render(<PricingSection />);

    expect(screen.getByRole('heading', { level: 3, name: 'Lite Pago' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Lite Plus' })).toBeInTheDocument();
    expect(screen.getByText('Hasta 300 productos publicados.')).toBeInTheDocument();
    expect(screen.getByText('Personalización avanzada: edición del negocio.')).toBeInTheDocument();
    expect(
      screen.getByText('SEO avanzado: controla cómo te encuentra Google.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Dashboard de ventas y métricas de progreso.')).toBeInTheDocument();
    expect(screen.getByText(/Ahorra 2 meses con pago anual/)).toBeInTheDocument();
    expect(screen.getByText('Hasta 600 productos publicados.')).toBeInTheDocument();
    expect(screen.getByText('Hasta 3 imágenes por producto.')).toBeInTheDocument();
    expect(screen.getByText('Equipo de hasta 4 usuarios adicionales.')).toBeInTheDocument();
    expect(screen.getByText('Más capacidad')).toBeInTheDocument();
  });

  it('points both plan CTAs to the auth flow', () => {
    render(<PricingSection />);

    expect(screen.getByRole('link', { name: /Elegir Lite Pago/ })).toHaveAttribute('href', '/auth');
    expect(screen.getByRole('link', { name: /Elegir Lite Plus/ })).toHaveAttribute('href', '/auth');
  });

  it('renders the active promotion and applies its monthly and annual prices', async () => {
    const user = userEvent.setup();
    render(<PricingSection promotion={NAVIDAD_PROMOTION} />);

    expect(screen.getByText(/20% OFF en Lite Pago/)).toBeInTheDocument();
    expect(screen.getByText('S/31.2')).toBeInTheDocument();
    expect(screen.getByText('S/39')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Anual' }));
    expect(screen.getByText('S/26')).toBeInTheDocument();
    expect(screen.getByText('S/32.5')).toBeInTheDocument();
  });

  it('loads a promotion from the public endpoint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ promotion: NAVIDAD_PROMOTION }),
      }),
    );

    render(<PricingSection />);

    expect(await screen.findByText(/20% OFF en Lite Pago/)).toBeInTheDocument();
    expect(screen.getByText('S/31.2')).toBeInTheDocument();
  });
});
