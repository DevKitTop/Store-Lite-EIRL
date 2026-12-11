import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import DemoSection from '../DemoSection';

/**
 * T5 — storefront demo parity with `docs/template/store-lite-landing-v3.html`
 * lines 860-890. The window is an illustration, so it is exposed as a single
 * labelled image instead of leaking its fake product text to assistive tech.
 */

describe('DemoSection — v3 storefront demo', () => {
  it('renders the section with id="demo" as the scroll target', () => {
    const { container } = render(<DemoSection />);
    expect(container.querySelector('section[id="demo"]')).not.toBeNull();
  });

  it('renders the eyebrow and the gradient headline', () => {
    render(<DemoSection />);

    expect(screen.getByText('Mira cómo se ve')).toBeInTheDocument();
    expect(screen.getByText('Una tienda que se siente')).toBeInTheDocument();
    expect(screen.getByText('tuya.')).toBeInTheDocument();
  });

  it('renders the lead and the three check-list items', () => {
    const { container } = render(<DemoSection />);

    expect(
      screen.getByText(
        'Tus clientes entran, descubren tus productos y realizan su compra desde una tienda diseñada para verse bien en cualquier pantalla.',
      ),
    ).toBeInTheDocument();

    [
      'Presenta tus productos con fotos, precios y detalles.',
      'Facilita la navegación desde celulares y computadoras.',
      'Comparte el enlace de tu tienda donde están tus clientes.',
    ].forEach((item) => expect(screen.getByText(item)).toBeInTheDocument());

    expect(container.querySelectorAll('ul li svg[aria-hidden="true"]')).toHaveLength(3);
  });

  it('links the demo CTA to the plans anchor', () => {
    render(<DemoSection />);

    const cta = screen.getByRole('link', { name: /Quiero tener mi tienda/ });
    expect(cta).toHaveAttribute('href', '#pricing');
  });

  it('exposes the storefront mockup as one labelled image', () => {
    render(<DemoSection />);

    const window = screen.getByRole('img', { name: 'Ejemplo visual de una tienda de productos' });
    expect(window).toBeInTheDocument();
    expect(screen.getByText('Vista de tienda · Ejemplo ilustrativo')).toBeInTheDocument();
    expect(screen.getByText('Encuentra algo que te encante.')).toBeInTheDocument();
  });

  it('shows the three illustrative catalog products with prices', () => {
    render(<DemoSection />);

    [
      ['Chaqueta Nórdica', 'S/ 149.00'],
      ['Jarrón Arena', 'S/ 69.00'],
      ['Reloj Minimal', 'S/ 119.00'],
    ].forEach(([name, price]) => {
      expect(screen.getByText(name)).toBeInTheDocument();
      expect(screen.getByText(price)).toBeInTheDocument();
    });
  });

  it('marks the demo copy and window as motion targets', () => {
    const { container } = render(<DemoSection />);
    expect(container.querySelectorAll('[data-motion]')).toHaveLength(2);
  });
});
