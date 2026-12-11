import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ValueStripSection from '../ValueStripSection';

/**
 * T3 — value strip parity with `docs/template/store-lite-landing-v3.html`
 * (lines 809-826). It carries no fabricated numbers: only product claims the
 * repo supports.
 */

describe('ValueStripSection — v3 value strip', () => {
  it('renders a labelled region between the hero and the benefits grid', () => {
    render(<ValueStripSection />);

    const region = screen.getByRole('region', { name: 'Lo esencial para tu tienda' });
    expect(region.tagName).toBe('SECTION');
  });

  it('renders the three value items with their copy', () => {
    render(<ValueStripSection />);

    [
      ['Tu propia tienda', 'Un espacio para tu negocio'],
      ['Compras más fáciles', 'Un recorrido claro para tus clientes'],
      ['Todo más ordenado', 'Productos y pedidos en un lugar'],
    ].forEach(([title, description]) => {
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText(description)).toBeInTheDocument();
    });
  });

  it('keeps the decorative icons out of the accessibility tree', () => {
    const { container } = render(<ValueStripSection />);

    const icons = container.querySelectorAll('svg');
    expect(icons).toHaveLength(3);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('exposes the motion hook consumed by LandingMotion', () => {
    const { container } = render(<ValueStripSection />);

    expect(container.querySelector('[data-motion]')).not.toBeNull();
  });
});
