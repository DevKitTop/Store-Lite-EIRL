import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HeroSection from '../HeroSection';

/**
 * T2 — Hero v3 parity with `docs/template/store-lite-landing-v3.html`
 * (lines 749-807), corrected for repo truth: the signup CTA points at `/auth`
 * (there is no `/registro` route) and the secondary CTA jumps to `#demo`.
 */

describe('HeroSection — v3 hero copy, CTAs and store mockup', () => {
  it('renders the section with id="inicio" as the scroll-spy target', () => {
    const { container } = render(<HeroSection />);
    expect(container.querySelector('section[id="inicio"]')).not.toBeNull();
  });

  it('renders the eyebrow, headline and lead copy', () => {
    render(<HeroSection />);

    expect(screen.getByText('Para negocios con RUC en Perú')).toBeInTheDocument();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Vende online y cobra con Yape, sin programar');

    expect(
      screen.getByText(
        'Crea tu tienda gratis en minutos y vende tu primer mes sin pagar el plan. Cobra con Yape y tarjeta, y emite boleta o factura electrónica en cada venta.',
      ),
    ).toBeInTheDocument();
  });

  it('points the primary CTA at the real signup route and the secondary at #como-funciona', () => {
    render(<HeroSection />);

    const primary = screen.getByRole('link', { name: /Crear mi tienda gratis/ });
    expect(primary).toHaveAttribute('href', '/auth');

    const secondary = screen.getByRole('link', { name: /Ver cómo funciona/ });
    expect(secondary).toHaveAttribute('href', '#como-funciona');

    expect(primary).not.toHaveAttribute('data-signup');
    expect(secondary).not.toHaveAttribute('data-demo');
  });

  it('renders the three trust micro-checks below the CTAs', () => {
    render(<HeroSection />);

    ['Primer mes gratis', 'Boleta y factura electrónica', 'Sin permanencia'].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it('renders the dashboard panel, mobile storefront phone and recent orders', () => {
    render(<HeroSection />);

    expect(
      screen.getByRole('img', {
        name: /Vista ilustrativa del panel de ventas y tienda online creada con Store Lite/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Panel de mi tienda · en vivo/)).toBeInTheDocument();
    expect(screen.getByText('S/ 1,240')).toBeInTheDocument();
    expect(screen.getByText('Tienda Aurora')).toBeInTheDocument();
    expect(screen.getByText('Nueva colección')).toBeInTheDocument();
    expect(screen.getByText('Envíos a todo el Perú')).toBeInTheDocument();
    expect(screen.getByText('Pagar con Yape')).toBeInTheDocument();
  });

  it('renders the highlighted products, recent orders and activity toasts', () => {
    render(<HeroSection />);

    expect(screen.getByText('Polo básico')).toBeInTheDocument();
    // S/ 59.00 appears twice: once as the product price and once in the recent orders row (#1040)
    expect(screen.getAllByText('S/ 59.00').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Mochila andina')).toBeInTheDocument();
    expect(screen.getByText('S/ 89.00')).toBeInTheDocument();

    expect(screen.getByText('Pedidos recientes')).toBeInTheDocument();
    expect(screen.getByText('Nuevo pedido · S/ 186.00')).toBeInTheDocument();
    expect(screen.getByText('Boleta B001-000125 emitida')).toBeInTheDocument();
    expect(screen.getByText('Stock actualizado')).toBeInTheDocument();
  });

  it('exposes the motion hooks consumed by LandingMotion', () => {
    const { container } = render(<HeroSection />);

    expect(container.querySelectorAll('[data-motion-hero]')).toHaveLength(2);
  });
});
