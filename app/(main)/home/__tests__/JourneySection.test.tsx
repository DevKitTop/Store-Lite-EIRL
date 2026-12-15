import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import JourneySection from '../JourneySection';

/**
 * T6 — `#como-funciona` scroll story parity with
 * `docs/template/store-lite-landing-v3.html` lines 892-1036.
 *
 * The four steps are real content and must be readable without JavaScript.
 * The laptop/phone illustration is decorative, so it is hidden from assistive
 * tech; `LandingMotion` drives it through `data-journey-*` hooks.
 */

const STEPS = [
  {
    marker: '01',
    kicker: 'El comienzo',
    title: 'Crea tu cuenta',
    description:
      'Regístrate con Google y completa los datos necesarios para identificar tu negocio. Sin empezar desde cero ni complicarte.',
    meta: 'Un registro claro y guiado',
    floatTitle: 'Cuenta creada',
    floatCopy: 'Tu primer paso está listo',
    stageLabel: 'De una cuenta a tu propia tienda.',
  },
  {
    marker: '02',
    kicker: 'Dale forma',
    title: 'Sube tus productos',
    description: 'Súbelos uno por uno o importa tu catálogo desde Excel.',
    meta: '169 productos importados',
    floatTitle: 'Catálogo en marcha',
    floatCopy: 'Tus productos toman forma',
    stageLabel: 'Organiza y presenta tus productos.',
  },
  {
    marker: '03',
    kicker: 'A tu medida',
    title: 'Elige tu plan',
    description:
      'Escoge la capacidad que necesita tu negocio. Ambos planes conservan la experiencia simple de Store Lite.',
    meta: 'Más capacidad cuando la necesitas',
    floatTitle: 'Plan a tu medida',
    floatCopy: 'La capacidad que necesitas',
    stageLabel: 'Elige el espacio para tu negocio.',
  },
  {
    marker: '04',
    kicker: 'Ya está lista',
    title: 'Comparte y vende',
    description:
      'Publica tu tienda, comparte su enlace y ofrece a tus clientes una experiencia de compra sencilla.',
    meta: 'Tu negocio, más cerca de tus clientes',
    floatTitle: 'Tienda publicada',
    floatCopy: 'Lista para compartir',
    stageLabel: 'Tu tienda online, lista para tus clientes.',
  },
] as const;

describe('JourneySection — v3 scroll story', () => {
  it('renders the section with id="como-funciona" as the scroll target', () => {
    const { container } = render(<JourneySection />);
    expect(container.querySelector('section[id="como-funciona"]')).not.toBeNull();
  });

  it('renders the eyebrow, the two-line gradient headline and the lead', () => {
    render(<JourneySection />);

    expect(screen.getByText('Así de sencillo')).toBeInTheDocument();
    expect(screen.getByText('De tu negocio a Internet')).toBeInTheDocument();
    expect(screen.getByText('en cuatro pasos.')).toBeInTheDocument();
    expect(
      screen.getByText('Acompaña el recorrido. Tu tienda va tomando forma mientras avanzas.'),
    ).toBeInTheDocument();
  });

  it('renders the four steps with their marker, kicker, copy and meta line', () => {
    render(<JourneySection />);

    STEPS.forEach((step) => {
      // "03" also shows up as a catalog stat, so match the marker by presence.
      expect(screen.getAllByText(step.marker).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(step.kicker)).toBeInTheDocument();
      expect(screen.getByText(step.title)).toBeInTheDocument();
      expect(screen.getByText(step.description)).toBeInTheDocument();
      expect(screen.getByText(step.meta)).toBeInTheDocument();
    });
  });

  it('port Step 2 from the template: Excel import, product count and loading bar', () => {
    const { container } = render(<JourneySection />);

    expect(screen.getByText('catalogo.xlsx')).toBeInTheDocument();
    expect(screen.getByText('169 productos')).toBeInTheDocument();
    expect(container.querySelector('[data-journey-upload-bar]')).not.toBeNull();
  });

  it('step 4 exposes the subdomain typing target and the paid-order chips', () => {
    const { container } = render(<JourneySection />);

    const typed = container.querySelector('[data-journey-typing]');
    expect(typed).not.toBeNull();
    expect(typed?.textContent).toBe('mitienda.storelite.app');

    const chips = Array.from(container.querySelectorAll('[data-journey-sale]'));
    expect(chips).toHaveLength(3);
    for (const chip of chips) {
      // Decorative: the parent step mini is aria-hidden, so AT never sees them.
      expect(chip.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(chip.textContent).toContain('S/');
    }
  });

  it('starts on step 01 with aria-current and exposes the motion descriptors', () => {
    const { container } = render(<JourneySection />);

    const steps = Array.from(container.querySelectorAll<HTMLElement>('[data-journey-step]'));
    expect(steps).toHaveLength(4);

    STEPS.forEach((step, index) => {
      const rendered = steps.at(index);
      expect(rendered?.dataset.floatTitle).toBe(step.floatTitle);
      expect(rendered?.dataset.floatCopy).toBe(step.floatCopy);
      expect(rendered?.dataset.stageLabel).toBe(step.stageLabel);
    });

    expect(steps[0]?.getAttribute('aria-current')).toBe('step');
    expect(steps[0]?.getAttribute('data-active')).toBe('true');
    expect(steps[0]?.getAttribute('data-state')).toBe('active');
    expect(steps[1]?.getAttribute('aria-current')).toBeNull();
    expect(steps[1]?.getAttribute('data-active')).toBeNull();
    expect(steps[1]?.getAttribute('data-state')).toBe('upcoming');
  });

  it('exposes the rail markers and the travelling head for the scroll story', () => {
    const { container } = render(<JourneySection />);

    const markers = Array.from(container.querySelectorAll('[data-journey-marker]'));
    expect(markers).toHaveLength(4);

    expect(container.querySelector('[data-journey-track]')).not.toBeNull();
    expect(container.querySelector('[data-journey-progress]')).not.toBeNull();
    expect(container.querySelector('[data-journey-head]')).not.toBeNull();
  });

  it('renders the initial stage state: counter, active dot and labels', () => {
    const { container } = render(<JourneySection />);

    expect(screen.getByText('PASO 01 / 04')).toBeInTheDocument();
    expect(screen.getByText('Cuenta creada')).toBeInTheDocument();
    expect(screen.getByText('Tu primer paso está listo')).toBeInTheDocument();
    expect(screen.getByText('De una cuenta a tu propia tienda.')).toBeInTheDocument();

    const dots = Array.from(container.querySelectorAll('[data-journey-dot]'));
    expect(dots).toHaveLength(4);
    expect(dots[0]?.getAttribute('data-active')).toBe('true');
    expect(dots[1]?.getAttribute('data-active')).toBeNull();

    expect(container.querySelector('[data-journey-progress]')).not.toBeNull();
  });

  it('renders four scenes inside one decorative device column', () => {
    const { container } = render(<JourneySection />);

    const scenes = Array.from(container.querySelectorAll('[data-journey-scene]'));
    expect(scenes).toHaveLength(4);
    expect(scenes[0]?.getAttribute('data-active')).toBe('true');
    expect(scenes[1]?.getAttribute('data-active')).toBeNull();

    const aside = container.querySelector('aside');
    expect(aside).not.toBeNull();
    expect(aside?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the mini illustrations out of the accessibility tree', () => {
    const { container } = render(<JourneySection />);

    // Four step minis plus the whole device column.
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(4);
    expect(screen.getAllByText('mitienda.storelite.app').length).toBeGreaterThan(0);
  });

  it('uses the real plan labels and prices instead of the template Lite Page', () => {
    const { container } = render(<JourneySection />);

    expect(screen.getAllByText('Lite Pago').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lite Plus').length).toBeGreaterThan(0);
    expect(screen.getAllByText('S/39').length).toBeGreaterThan(0);
    expect(screen.getByText('S/79')).toBeInTheDocument();
    expect(screen.queryByText('Lite Page')).toBeNull();

    // The plan labels show up in both the step mini and the plan scene.
    expect(container.textContent).toContain('Lite Pago');
  });

  it('closes with the bottom note and marks the page blocks as motion targets', () => {
    const { container } = render(<JourneySection />);

    expect(screen.getByText('Y listo.')).toBeInTheDocument();
    expect(
      screen.getByText(/Una tienda online para compartir con tus clientes, sin complicaciones\./),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-motion]')).toHaveLength(2);
  });
});
