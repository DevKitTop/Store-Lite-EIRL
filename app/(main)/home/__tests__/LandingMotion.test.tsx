import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * T1 — `LandingMotion` shared motion layer.
 *
 * Contract:
 * - renders the landing `<main>` landmark and never hides children in markup
 *   (motion is progressive enhancement: no JavaScript still shows the content)
 * - registers the ScrollTrigger plugin inside the effect (never at import time)
 * - animates `[data-motion-hero]` children on load and `[data-motion]` blocks on
 *   scroll only when the visitor did not request reduced motion
 * - reverts every GSAP context on unmount
 */

const motion = vi.hoisted(() => {
  const revert = vi.fn();
  const from = vi.fn();
  const toArray = vi.fn((selector: string, scope?: Element | null) =>
    scope ? Array.from(scope.querySelectorAll(selector)) : [],
  );
  const registerPlugin = vi.fn();
  const refresh = vi.fn();
  const matchMediaRevert = vi.fn();
  const add = vi.fn((query: string, callback: () => void) => {
    if (window.matchMedia(query).matches) callback();
  });
  const matchMedia = vi.fn(() => ({ add, revert: matchMediaRevert }));
  const context = vi.fn((callback: () => void) => {
    callback();
    return { revert };
  });

  return {
    add,
    context,
    from,
    matchMedia,
    matchMediaRevert,
    refresh,
    registerPlugin,
    revert,
    toArray,
  };
});

vi.mock('gsap', () => ({
  gsap: {
    context: motion.context,
    from: motion.from,
    matchMedia: motion.matchMedia,
    registerPlugin: motion.registerPlugin,
    utils: { toArray: motion.toArray },
  },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { refresh: motion.refresh },
}));

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query.includes('no-preference')
          ? !reduced
          : query.includes('reduce')
            ? reduced
            : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }) as unknown as MediaQueryList,
  );
}

async function importComponent() {
  const mod = await import('../LandingMotion');
  return mod.default;
}

beforeEach(() => {
  motion.add.mockClear();
  motion.context.mockClear();
  motion.from.mockClear();
  motion.matchMedia.mockClear();
  motion.registerPlugin.mockClear();
  motion.refresh.mockClear();
  motion.revert.mockClear();
  motion.toArray.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('T1 — LandingMotion', () => {
  it('renders the landing main landmark with its children visible in markup', async () => {
    stubReducedMotion(true);
    const LandingMotion = await importComponent();

    render(
      <LandingMotion>
        <section data-motion-hero>
          <h1>Enfocate en vender</h1>
        </section>
        <section data-motion>Beneficios</section>
      </LandingMotion>,
    );

    const main = screen.getByRole('main');
    expect(main).toBeInTheDocument();
    expect(main.querySelector('[data-motion-hero]')).not.toBeNull();
    // Progressive enhancement: markup never carries an inline hiding style.
    expect(main.querySelector('[data-motion]')?.getAttribute('style')).toBeNull();
    expect(screen.getByText('Beneficios')).toBeVisible();
  });

  it('registers the ScrollTrigger plugin inside the effect', async () => {
    stubReducedMotion(true);
    const LandingMotion = await importComponent();

    render(<LandingMotion>content</LandingMotion>);

    expect(motion.registerPlugin).toHaveBeenCalledTimes(1);
  });

  it('animates the hero children on load and the reveal blocks on scroll when motion is allowed', async () => {
    stubReducedMotion(false);
    const LandingMotion = await importComponent();

    const { container } = render(
      <LandingMotion>
        <div data-motion-hero>
          <h1>Hero title</h1>
          <p>Hero copy</p>
        </div>
        <article data-motion>Card one</article>
        <article data-motion>Card two</article>
      </LandingMotion>,
    );

    const hero = container.querySelector('[data-motion-hero]');
    const cards = Array.from(container.querySelectorAll('[data-motion]'));
    expect(cards).toHaveLength(2);

    const heroCall = motion.from.mock.calls.find(
      ([target]) => target !== undefined && (target as Element[]).length === 2,
    );
    expect(heroCall?.[1]).toMatchObject({ autoAlpha: 0, ease: 'power3.out', stagger: 0.085 });

    const cardCalls = motion.from.mock.calls.filter(
      ([, vars]) => (vars as { scrollTrigger?: unknown }).scrollTrigger,
    );
    expect(cardCalls).toHaveLength(2);
    expect(cardCalls[0]?.[1]).toMatchObject({
      scrollTrigger: { once: true, start: 'top 91%', trigger: cards[0] },
    });
    expect(motion.refresh).toHaveBeenCalled();
    expect(hero).not.toBeNull();
  });

  it('never animates when the visitor requested reduced motion', async () => {
    stubReducedMotion(true);
    const LandingMotion = await importComponent();

    render(
      <LandingMotion>
        <div data-motion-hero>
          <h1>Hero title</h1>
        </div>
        <article data-motion>Card one</article>
      </LandingMotion>,
    );

    expect(motion.matchMedia).toHaveBeenCalled();
    expect(motion.from).not.toHaveBeenCalled();
  });

  it('reverts the GSAP context on unmount', async () => {
    stubReducedMotion(false);
    const LandingMotion = await importComponent();

    const { unmount } = render(<LandingMotion>content</LandingMotion>);
    expect(motion.revert).not.toHaveBeenCalled();

    unmount();
    expect(motion.revert).toHaveBeenCalledTimes(1);
  });
});
