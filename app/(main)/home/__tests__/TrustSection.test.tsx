import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TrustSection from '../TrustSection';

describe('TrustSection — v3 trust grid', () => {
  it('renders the #confianza section with the template heading', () => {
    const { container } = render(<TrustSection />);

    const section = container.querySelector('section[id="confianza"]');
    expect(section).not.toBeNull();
    expect(section).toHaveAttribute('aria-labelledby', 'confianza-title');
    expect(
      screen.getByRole('heading', { level: 2, name: /Tu tienda, con lo necesario/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('para empezar tranquilo.')).toBeInTheDocument();
    expect(screen.getByText('Sin complicaciones')).toBeInTheDocument();
  });

  it('renders the three trust cards with real security copy', () => {
    render(<TrustSection />);

    const cards = [
      { title: 'Pagos seguros', copy: /Culqi, con estándar PCI DSS/ },
      { title: 'Datos protegidos', copy: /SSL y los datos de tus clientes viajan cifrados/ },
      { title: 'Información transparente', copy: /sin comisiones por venta/ },
    ];

    expect(screen.getAllByRole('article')).toHaveLength(3);

    cards.forEach((card) => {
      expect(screen.getByRole('heading', { level: 3, name: card.title })).toBeInTheDocument();
      expect(screen.getByText(card.copy)).toBeInTheDocument();
    });
  });

  it('marks the card icons as decorative', () => {
    const { container } = render(<TrustSection />);

    const icons = Array.from(container.querySelectorAll('article svg'));
    expect(icons).toHaveLength(3);
    icons.forEach((icon) => {
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
