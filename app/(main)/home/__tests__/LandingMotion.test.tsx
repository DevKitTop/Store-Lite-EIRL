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
  const fromTo = vi.fn();
  const set = vi.fn();
  const to = vi.fn();
  const create = vi.fn();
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
    create,
    from,
    fromTo,
    matchMedia,
    matchMediaRevert,
    refresh,
    registerPlugin,
    revert,
    set,
    to,
    toArray,
  };
});

vi.mock('gsap', () => ({
  gsap: {
    context: motion.context,
    from: motion.from,
    fromTo: motion.fromTo,
    matchMedia: motion.matchMedia,
    registerPlugin: motion.registerPlugin,
    set: motion.set,
    to: motion.to,
    utils: { toArray: motion.toArray },
  },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { create: motion.create, refresh: motion.refresh },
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
  motion.create.mockClear();
  motion.from.mockClear();
  motion.fromTo.mockClear();
  motion.matchMedia.mockClear();
  motion.registerPlugin.mockClear();
  motion.refresh.mockClear();
  motion.revert.mockClear();
  motion.set.mockClear();
  motion.to.mockClear();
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

  const JOURNEY_DESCRIPTORS = [
    { floatTitle: 'Cuenta creada', floatCopy: 'Tu primer paso está listo', stage: 'Uno' },
    { floatTitle: 'Catálogo en marcha', floatCopy: 'Tus productos toman forma', stage: 'Dos' },
    { floatTitle: 'Plan a tu medida', floatCopy: 'La capacidad que necesitas', stage: 'Tres' },
    { floatTitle: 'Tienda publicada', floatCopy: 'Lista para compartir', stage: 'Cuatro' },
  ];

  function JourneyFixture() {
    return (
      <section id="como-funciona">
        <div data-journey>
          <div data-journey-steps>
            <div data-journey-track />
            <div data-journey-progress />
            <div data-journey-head />
            {JOURNEY_DESCRIPTORS.map((descriptor, index) => (
              <article
                key={descriptor.floatTitle}
                data-journey-step
                data-float-title={descriptor.floatTitle}
                data-float-copy={descriptor.floatCopy}
                data-stage-label={descriptor.stage}
                data-active={index === 0 ? 'true' : undefined}
                data-state={index === 0 ? 'active' : 'upcoming'}
              >
                <span data-journey-marker />
              </article>
            ))}
          </div>
          {JOURNEY_DESCRIPTORS.map((descriptor) => (
            <div
              key={`scene-${descriptor.floatTitle}`}
              data-journey-scene
              data-active={descriptor.floatTitle === 'Cuenta creada' ? 'true' : undefined}
            />
          ))}
          {JOURNEY_DESCRIPTORS.map((descriptor) => (
            <i key={`dot-${descriptor.floatTitle}`} data-journey-dot />
          ))}
          <span data-journey-count>PASO 01 / 04</span>
          <b data-journey-float-title>Cuenta creada</b>
          <small data-journey-float-copy>Tu primer paso está listo</small>
          <span data-journey-label>Uno</span>
        </div>
      </section>
    );
  }

  async function renderJourney() {
    stubReducedMotion(false);
    const LandingMotion = await importComponent();

    const { container } = render(
      <LandingMotion>
        <JourneyFixture />
      </LandingMotion>,
    );

    const journey = container.querySelector<HTMLElement>('[data-journey]');
    return {
      count: journey?.querySelector<HTMLElement>('[data-journey-count]'),
      dots: Array.from(journey?.querySelectorAll<HTMLElement>('[data-journey-dot]') ?? []),
      floatTitle: journey?.querySelector<HTMLElement>('[data-journey-float-title]'),
      head: journey?.querySelector<HTMLElement>('[data-journey-head]'),
      label: journey?.querySelector<HTMLElement>('[data-journey-label]'),
      progress: journey?.querySelector<HTMLElement>('[data-journey-progress]'),
      scenes: Array.from(journey?.querySelectorAll<HTMLElement>('[data-journey-scene]') ?? []),
      steps: Array.from(journey?.querySelectorAll<HTMLElement>('[data-journey-step]') ?? []),
      stepsList: journey?.querySelector<HTMLElement>('[data-journey-steps]'),
    };
  }

  it('wires the journey rail, head and one scroll trigger per step', async () => {
    const { stepsList, progress, head, steps } = await renderJourney();

    // GSAP takes over the dimming only after it can animate.
    expect(stepsList?.getAttribute('data-gsap')).toBe('ready');
    expect(motion.set).toHaveBeenCalledWith(progress, { scaleY: 0 });

    const progressCall = motion.to.mock.calls[0]?.[1] as {
      scaleY?: number;
      ease?: string;
      scrollTrigger?: Record<string, unknown>;
    };
    expect(progressCall).toMatchObject({
      ease: 'none',
      scaleY: 1,
      scrollTrigger: {
        end: 'top 56%',
        endTrigger: steps[3],
        scrub: 0.55,
        start: 'top 56%',
        trigger: stepsList,
      },
    });

    // The travelling head rides the same scroll range as the fill.
    const headCall = motion.fromTo.mock.calls[0];
    expect(headCall?.[0]).toBe(head);
    expect(headCall?.[2]).toMatchObject({
      ease: 'none',
      opacity: 1,
      scrollTrigger: {
        end: 'top 56%',
        endTrigger: steps[3],
        start: 'top 56%',
        trigger: stepsList,
      },
    });

    expect(motion.create).toHaveBeenCalledTimes(4);
    motion.create.mock.calls.forEach(([vars], index) => {
      expect((vars as { trigger: HTMLElement }).trigger).toBe(steps.at(index));
      expect((vars as { start: string }).start).toBe('top 56%');
    });
  });

  it('walks the journey forward and keeps passed steps glowing', async () => {
    const { steps, scenes, dots, count, floatTitle, label } = await renderJourney();

    // Initial state is step 01.
    expect(steps[0]?.getAttribute('data-active')).toBe('true');
    expect(steps[0]?.getAttribute('data-state')).toBe('active');
    expect(steps[1]?.getAttribute('data-state')).toBe('upcoming');
    expect(count?.textContent).toBe('PASO 01 / 04');

    // Scrolling into step 03 switches the counter, floats, scene and dot.
    const onEnter = (motion.create.mock.calls[2]?.[0] as { onEnter: () => void }).onEnter;
    onEnter();

    expect(count?.textContent).toBe('PASO 03 / 04');
    expect(floatTitle?.textContent).toBe('Plan a tu medida');
    expect(label?.textContent).toBe('Tres');
    expect(steps[0]?.getAttribute('data-active')).toBeNull();
    expect(steps[0]?.getAttribute('data-state')).toBe('done');
    expect(steps[1]?.getAttribute('data-state')).toBe('done');
    expect(steps[2]?.getAttribute('data-active')).toBe('true');
    expect(steps[2]?.getAttribute('data-state')).toBe('active');
    expect(steps[3]?.getAttribute('data-state')).toBe('upcoming');
    expect(steps[2]?.getAttribute('aria-current')).toBe('step');
    expect(scenes[2]?.getAttribute('data-active')).toBe('true');
    expect(scenes[0]?.getAttribute('data-active')).toBeNull();
    expect(dots[2]?.getAttribute('data-active')).toBe('true');
    expect(dots[0]?.getAttribute('data-active')).toBeNull();
  });

  it('restores the earlier journey state when scrolling back up', async () => {
    const { steps } = await renderJourney();

    const enter = motion.create.mock.calls[2]?.[0] as { onEnter: () => void };
    enter.onEnter();

    const onEnterBack = (motion.create.mock.calls[0]?.[0] as { onEnterBack: () => void })
      .onEnterBack;
    onEnterBack();

    expect(steps[0]?.getAttribute('data-state')).toBe('active');
    expect(steps[2]?.getAttribute('data-state')).toBe('upcoming');
    expect(steps[2]?.getAttribute('data-active')).toBeNull();
  });
});
