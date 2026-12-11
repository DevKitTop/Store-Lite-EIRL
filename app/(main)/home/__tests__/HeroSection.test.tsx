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

  it('renders the v3 eyebrow, headline and lead copy', () => {
    render(<HeroSection />);

    expect(screen.getByText('Tu negocio, ahora en línea')).toBeInTheDocument();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Tu tienda online.');
    expect(heading).toHaveTextContent('Simple, rápida y directa.');

    expect(
      screen.getByText(
        'Presenta tus productos, recibe pedidos y ofrece a tus clientes una experiencia de compra profesional. Sin complicarte con tecnología.',
      ),
    ).toBeInTheDocument();
  });

  it('points the primary CTA at the real signup route and the secondary at the demo anchor', () => {
    render(<HeroSection />);

    const primary = screen.getByRole('link', { name: /Crear cuenta gratis/ });
    expect(primary).toHaveAttribute('href', '/auth');

    const secondary = screen.getByRole('link', { name: /Ver una tienda de ejemplo/ });
    expect(secondary).toHaveAttribute('href', '#demo');

    expect(primary).not.toHaveAttribute('data-signup');
    expect(secondary).not.toHaveAttribute('data-demo');
  });

  it('keeps the trials note and the three value pills', () => {
    render(<HeroSection />);

    expect(
      screen.getByText('Crear tu cuenta es gratis. Elige un plan para publicar tu tienda.'),
    ).toBeInTheDocument();

    ['Catálogo online', 'Pedidos organizados', 'Pagos online'].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it('renders the storefront mockup with the real store subdomain', () => {
    render(<HeroSection />);

    expect(
      screen.getByRole('img', { name: /Vista ilustrativa de una tienda online/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('mitienda.storelite.app')).toBeInTheDocument();
    expect(screen.getByText('MÍA')).toBeInTheDocument();
    expect(screen.getByText('STUDIO')).toBeInTheDocument();
    expect(screen.getByText('Detalles que hablan de ti.')).toBeInTheDocument();
  });

  it('renders the highlighted products and the two floating tags', () => {
    render(<HeroSection />);

    expect(screen.getByText('Bolso Aura')).toBeInTheDocument();
    expect(screen.getByText('S/ 89.00')).toBeInTheDocument();
    expect(screen.getByText('Vaso Nube')).toBeInTheDocument();
    expect(screen.getByText('S/ 45.00')).toBeInTheDocument();
    expect(screen.getByText('Urban Classic')).toBeInTheDocument();
    expect(screen.getByText('S/ 129.00')).toBeInTheDocument();

    expect(screen.getByText('Tu catálogo, ordenado')).toBeInTheDocument();
    expect(screen.getByText('Compra sencilla')).toBeInTheDocument();
  });

  it('exposes the motion hooks consumed by LandingMotion', () => {
    const { container } = render(<HeroSection />);

    expect(container.querySelectorAll('[data-motion-hero]')).toHaveLength(2);
  });
});
