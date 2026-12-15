import { ThemeProvider } from '@/shared/context/ThemeContext';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HomePage from '../../../page';

/**
 * T-040 — Full-page integration test.
 * Renders the real `HomePage` from app/page.tsx with ThemeProvider and the
 * session-redirect mocks, then proves:
 * - section order matches the mockup (nav → hero → solutions → CTA banner →
 *   stats → process → pricing → trust → contact → faq → footer)
 * - CTA banner sits between Solutions and Stats
 * - theme toggle drives html[data-theme]
 * - scroll-spy responds to IntersectionObserver on the assembled page
 * - no legacy global landing classes leak into the rendered DOM
 * - section CSS modules carry the responsive breakpoints
 */

// ── Mocks ────────────────────────────────────────────

const mockRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
};
vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: null, session: null, loading: false }),
}));

class MockIntersectionObserver {
  callback: (entries: IntersectionObserverEntry[]) => void;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn();
  root = null;
  rootMargin = '';
  thresholds: number[] = [];

  constructor(callback: (entries: IntersectionObserverEntry[]) => void) {
    this.callback = callback;
  }

  simulateIntersection(entries: IntersectionObserverEntry[]) {
    this.callback(entries);
  }
}

let observerInstance: MockIntersectionObserver;

const observerFactory = function observerFactory(
  callback: (entries: IntersectionObserverEntry[]) => void,
): MockIntersectionObserver {
  const instance = new MockIntersectionObserver(callback);
  observerInstance = instance;
  return instance;
};

vi.stubGlobal('IntersectionObserver', observerFactory);

const mockMatchMedia = vi.fn().mockImplementation((query) => ({
  matches: query === '(prefers-color-scheme: dark)',
  media: query,
  onchange: null,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
}));

const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'matchMedia', { value: mockMatchMedia, writable: true });
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage, writable: true });
Object.defineProperty(window, 'scrollTo', { value: vi.fn(), writable: true });

// ── CSS module reads (responsive assertions) ──

const moduleDir = dirname(fileURLToPath(import.meta.url));
const homeDir = join(moduleDir, '..');
const readModule = (name: string) => readFileSync(join(homeDir, `${name}.module.css`), 'utf-8');

// ── Helpers ──

function renderHome() {
  return render(
    <ThemeProvider>
      <HomePage />
    </ThemeProvider>,
  );
}

function sectionIndexByText(sections: Element[], text: string): number {
  return sections.findIndex((section) => (section.textContent ?? '').includes(text));
}

describe('T-040 — landing page integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders every section in the mockup order with its scroll-spy id', () => {
    const { container } = renderHome();

    const sectionIds = Array.from(container.querySelectorAll('section[id]')).map((s) => s.id);
    expect(sectionIds).toEqual([
      'inicio',
      'beneficios',
      'demo',
      'como-funciona',
      'todo-incluido',
      'planes',
      'confianza',
      'contacto',
      'faq',
    ]);

    const footer = container.querySelector('footer#footer');
    expect(footer).not.toBeNull();

    // Headline of the hero proves the updated HeroSection copy is live.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Vende online y cobra con Yape, sin programar',
    );
  });

  it('places the payment methods marquee right after the hero, with no value strip', () => {
    const { container } = renderHome();
    const sections = Array.from(container.querySelectorAll('section'));
    const hero = sections.findIndex((section) => section.id === 'inicio');
    const marquee = sections.findIndex((section) =>
      (section.textContent ?? '').includes('Cobra como prefieren tus clientes'),
    );
    expect(hero).toBeGreaterThanOrEqual(0);
    expect(marquee).toBe(hero + 1);
    expect(container.querySelector('section[aria-label="Lo esencial para tu tienda"]')).toBeNull();
    expect(screen.getAllByText('Yape').length).toBeGreaterThan(0);
  });

  it('places the final CTA below the FAQ', () => {
    const { container } = renderHome();
    const sections = Array.from(container.querySelectorAll('section'));
    const bannerText = 'Tu negocio merece su espacio en Internet.';

    const bannerIndex = sectionIndexByText(sections, bannerText);
    expect(bannerIndex).toBeGreaterThan(sectionIndexByText(sections, 'Preguntas frecuentes'));

    const bannerSection = sections[bannerIndex];
    const bannerLink = bannerSection.querySelector('a[href="/auth"]');
    expect(bannerLink).not.toBeNull();
    expect(bannerLink?.textContent).toContain('Crear cuenta gratis');
  });

  it('renders the PricingSection heading', () => {
    const { container } = renderHome();
    const pricingSection = container.querySelector('section[id="planes"]');
    expect(pricingSection).not.toBeNull();
    const h2 = pricingSection?.querySelector('h2');
    expect(h2).not.toBeNull();
    expect(h2?.textContent).toContain('Elige el espacio que');
  });

  it('renders the conversion sections: pricing, trust, contact card and FAQ', () => {
    renderHome();

    // The pricing heading contains an icon rendered as text, so match by partial text
    const pricingHeading = screen.getByRole('heading', {
      level: 2,
      name: /Elige el espacio que/,
    });
    expect(pricingHeading).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Tu tienda, con lo necesario/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: '¿Hablamos por WhatsApp?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Preguntas frecuentes/ }),
    ).toBeInTheDocument();
  });

  it('toggles the theme on the full page and persists via html[data-theme]', async () => {
    renderHome();

    // Initial resolve: stored theme = null + mock matchMedia dark=true → system → 'dark'.
    // Label flips accordingly: effective dark → "Cambiar a tema claro".
    const toggle = screen.getByRole('button', { name: /Cambiar a tema/ });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await act(async () => {
      fireEvent.click(toggle);
    });

    // effective dark → toggle sets theme 'light'
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('app-theme', 'light');
    expect(screen.getByRole('button', { name: /Cambiar a tema/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('updates the scroll-spy active section when IntersectionObserver fires', () => {
    renderHome();

    expect(screen.getByRole('link', { name: 'Planes' })).not.toHaveAttribute('aria-current');

    act(() => {
      observerInstance!.simulateIntersection([
        {
          target: { id: 'planes' },
          isIntersecting: true,
          intersectionRatio: 1,
        } as IntersectionObserverEntry,
      ]);
    });

    expect(screen.getByRole('link', { name: 'Planes' })).toHaveAttribute('aria-current', 'page');
  });

  it('renders no legacy global landing classes in the DOM (all CSS Modules)', () => {
    const { container } = renderHome();
    const html = container.innerHTML;

    expect(html).not.toContain('landing-page-root');
    expect(html).not.toContain('hero-proof');
    expect(html).not.toContain('spotlight');
    expect(html).not.toContain('landing-hero');
    expect(html).not.toContain('glow-');
  });

  it('keeps the planes scroll-spy target available for nav links that anchor to it', () => {
    renderHome();
    const planesSection = document.getElementById('planes');
    expect(planesSection).not.toBeNull();
    const nav = screen.getByRole('navigation');
    const planesLink = within(nav).getByRole('link', { name: 'Planes' });
    expect(planesLink.getAttribute('href')).toBe('#planes');
  });

  it('every FloatingNav link target resolves to an existing landing anchor (T-044)', () => {
    const { container } = renderHome();
    const nav = screen.getByRole('navigation');
    const targets = within(nav)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
      .filter((href): href is string => href !== null && href.startsWith('#'));
    // Non-empty guard so the loop below really executes (no ghost loop).
    expect(targets).toHaveLength(4);
    for (const target of targets) {
      // '#proceso' (stale singular) would fail here: JourneySection renders id="como-funciona".
      expect(container.querySelector(target)).not.toBeNull();
    }
  });

  it('the scroll-spy observes the journey id and activates the Cómo funciona link (T-044)', () => {
    renderHome();
    const nav = screen.getByRole('navigation');
    const journeyLink = within(nav).getByRole('link', { name: 'Cómo funciona' });
    expect(journeyLink).not.toHaveAttribute('aria-current');

    act(() => {
      observerInstance!.simulateIntersection([
        {
          target: { id: 'como-funciona' },
          isIntersecting: true,
          intersectionRatio: 1,
        } as IntersectionObserverEntry,
      ]);
    });

    expect(journeyLink).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Planes' })).not.toHaveAttribute('aria-current');
  });

  describe('responsive breakpoints exist per section module', () => {
    const responsiveModules: readonly [string, RegExp][] = [
      ['AllIncludedSection', /@media\s*\(max-width: 900px\)/],
      ['FloatingNav', /@media\s*\(max-width: 900px\)/],
      ['HeroSection', /@media\s*\(max-width: 1050px\)/],
      ['ValueStripSection', /@media\s*\(max-width: 800px\)/],
      ['PaymentMethodsSection', /@media\s*\(max-width: 800px\)/],
      ['BenefitsSection', /@media\s*\(max-width: 1050px\)/],
      ['DemoSection', /@media\s*\(max-width: 800px\)/],
      ['StatsSection', /@media\s*\(max-width: 760px\)/],
      ['JourneySection', /@media\s*\(max-width: 800px\)/],
      ['PricingSection', /@media\s*\(max-width: 800px\)/],
      ['TrustSection', /@media\s*\(max-width: 600px\)/],
      ['ContactSection', /@media\s*\(min-width: 1024px\)/],
      ['FaqSection', /@media\s*\(max-width: 800px\)/],
      ['FooterSection', /@media\s*\(max-width: 760px\)/],
      ['CtaBanner', /@media\s*\(max-width: 600px\)/],
    ];

    it.each(responsiveModules)('%s defines its responsive breakpoint', (moduleName, pattern) => {
      expect(readModule(moduleName)).toMatch(pattern);
    });
  });
});
