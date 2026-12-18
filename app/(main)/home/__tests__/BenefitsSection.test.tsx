import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BenefitsSection from '../BenefitsSection';

/**
 * T4 — benefits grid parity with `docs/template/store-lite-landing-v3.html`
 * (lines 828-858): centered section head plus four feature cards with inline
 * SVG icons.
 */

describe('BenefitsSection — v3 benefits grid', () => {
  it('renders the section with id="beneficios" as the scroll-spy target', () => {
    const { container } = render(<BenefitsSection />);
    const section = container.querySelector('section[id="beneficios"]');
    expect(section).not.toBeNull();
  });

  it('renders the eyebrow and the two-line gradient headline', () => {
    render(<BenefitsSection />);

    expect(screen.getByText('Lo esencial, bien hecho')).toBeInTheDocument();
    expect(screen.getByText('Todo lo que necesitas.')).toBeInTheDocument();
    expect(screen.getByText('Nada que te complique.')).toBeInTheDocument();
    expect(
      screen.getByText('Una tienda fácil de entender para ti y fácil de usar para tus clientes.'),
    ).toBeInTheDocument();
  });

  it('renders the four feature cards with their title and copy', () => {
    render(<BenefitsSection />);

    [
      [
        'Tu tienda online',
        'Un espacio propio para mostrar tu negocio, tus productos y lo que hace especial a tu marca.',
      ],
      [
        'Catálogo ordenado',
        'Agrega tus productos, organiza la información y presenta tu catálogo con claridad.',
      ],
      [
        'Pagos online',
        'Ofrece a tus clientes una forma práctica de completar sus compras con los medios habilitados.',
      ],
      ['Pedidos en orden', 'Consulta y administra los pedidos de tu tienda desde un mismo lugar.'],
    ].forEach(([title, text]) => {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
    });
  });

  it('renders one decorative SVG icon per card, hidden from assistive tech', () => {
    const { container } = render(<BenefitsSection />);

    const icons = container.querySelectorAll('article svg');
    expect(icons).toHaveLength(4);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('exposes a data-motion reveal hook per card', () => {
    const { container } = render(<BenefitsSection />);

    expect(container.querySelectorAll('article[data-motion]')).toHaveLength(4);
  });
});
