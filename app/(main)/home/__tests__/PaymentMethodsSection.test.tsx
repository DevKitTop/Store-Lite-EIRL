import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PaymentMethodsSection from '../PaymentMethodsSection';

const METHODS = [
  'Yape',
  'Plin',
  'Visa',
  'Mastercard',
  'Culqi · PCI DSS',
  'Boleta electrónica',
  'Factura electrónica',
  'Subdominio gratis',
  'Chat en tiempo real',
] as const;

describe('PaymentMethodsSection — payment methods marquee', () => {
  it('renders a labelled section with the template heading', () => {
    const { container } = render(<PaymentMethodsSection />);

    const section = container.querySelector('section[aria-labelledby]');
    expect(section).not.toBeNull();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Cobra como prefieren tus clientes',
    );
  });

  it('exposes the template payment and capability pills once for assistive tech', () => {
    render(<PaymentMethodsSection />);

    const list = screen.getByRole('list', { name: 'Cobra como prefieren tus clientes' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([...METHODS]);

    // Decorative SVGs and the Yape dot never leak into the accessible name.
    for (const icon of list.querySelectorAll('svg')) {
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
    expect(list.querySelector('i')).toHaveAttribute('aria-hidden', 'true');
  });

  it('duplicates the track in a hidden clone so the GSAP loop is seamless', () => {
    const { container } = render(<PaymentMethodsSection />);

    const track = container.querySelector('[data-marquee-track]');
    expect(track).not.toBeNull();
    expect(track).toHaveAttribute('data-marquee-track');

    const clone = container.querySelector('[data-marquee-clone]');
    expect(clone).not.toBeNull();
    expect(clone).toHaveAttribute('aria-hidden', 'true');
    expect(clone?.querySelectorAll('[data-marquee-item]')).toHaveLength(METHODS.length);
  });

  it('keeps the markup server-rendered without inline style or script', () => {
    const { container } = render(<PaymentMethodsSection />);
    const html = container.innerHTML;
    expect(html).not.toContain('<style');
    expect(html).not.toContain('<script');
  });
});
