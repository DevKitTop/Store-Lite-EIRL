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
  const tween = (..._args: unknown[]) => ({ kill: vi.fn() });
  const from = vi.fn(tween);
  const fromTo = vi.fn(tween);
  const set = vi.fn();
  const to = vi.fn(tween);
  const create = vi.fn();
  const timeline = vi.fn(() => ({ to: vi.fn().mockReturnThis(), kill: vi.fn() }));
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
    timeline,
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
    timeline: motion.timeline,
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
  motion.matchMediaRevert.mockClear();
  motion.registerPlugin.mockClear();
  motion.refresh.mockClear();
  motion.revert.mockClear();
  motion.set.mockClear();
  motion.to.mockClear();
  motion.timeline.mockClear();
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

  it('sweeps the CTA shimmer left to right as a fast, repeating tween', async () => {
    stubReducedMotion(false);
    const LandingMotion = await importComponent();

    const { container } = render(
      <LandingMotion>
        <div data-motion-hero>
          <span data-hero-shimmer />
        </div>
      </LandingMotion>,
    );

    const shimmer = container.querySelector('[data-hero-shimmer]');
    const call = motion.fromTo.mock.calls.find(([target]) => target === shimmer);
    expect(call?.[1]).toMatchObject({ left: '-60%' });
    expect(call?.[2]).toMatchObject({
      duration: 2.2,
      ease: 'power1.inOut',
      left: '130%',
      repeat: -1,
      repeatDelay: 1.4,
    });
  });

  it('runs step 2 and step 4 extras only when those steps become active', async () => {
    const { steps } = await renderJourney();

    // At mount (step 01) nothing extra is animating.
    expect(
      motion.fromTo.mock.calls.some(([, vars]) => (vars as { width?: string })?.width === '23ch'),
    ).toBe(false);
    expect(motion.timeline).not.toHaveBeenCalled();

    // The upload bar fills when step 02 enters.
    const enterStep2 = (motion.create.mock.calls[1]?.[0] as { onEnter: () => void }).onEnter;
    enterStep2();

    // The subdomain types and ONE chip cycle starts only when step 04 enters.
    const enterStep4 = (motion.create.mock.calls[3]?.[0] as { onEnter: () => void }).onEnter;
    enterStep4();

    expect(motion.timeline).toHaveBeenCalledWith(
      expect.objectContaining({ repeat: -1, repeatDelay: 0.4 }),
    );
    const typeTimeline = motion.timeline.mock.results[0]?.value as { to: ReturnType<typeof vi.fn> };
    expect(typeTimeline.to).toHaveBeenCalledWith(
      expect.objectContaining({ count: 0 }),
      expect.objectContaining({ count: 22, ease: 'steps(22)' }),
    );
    expect(
      motion.to.mock.calls.some(([target]) =>
        (target as Element)?.hasAttribute?.('data-journey-caret'),
      ),
    ).toBe(true);

    // One repeating timeline cycles the chips: one floats up at a time.
    expect(motion.timeline).toHaveBeenCalledWith({ repeat: -1 });
    expect(motion.set).toHaveBeenCalledWith(expect.any(Array), { autoAlpha: 0, y: 8 });
    expect(steps).toHaveLength(4);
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

  it('staggers the capability cards as one group when motion is allowed', async () => {
    stubReducedMotion(false);
    const LandingMotion = await importComponent();

    const { container, unmount } = render(
      <LandingMotion>
        <div data-cards-reveal>
          <article>Card one</article>
          <article>Card two</article>
          <article>Card three</article>
        </div>
      </LandingMotion>,
    );

    const grid = container.querySelector('[data-cards-reveal]');
    const cards = Array.from(grid?.children ?? []);
    expect(cards).toHaveLength(3);

    const groupCall = motion.from.mock.calls.find(
      ([target]) => Array.isArray(target) && target.length === 3,
    );
    expect(groupCall?.[1]).toMatchObject({
      autoAlpha: 0,
      ease: 'power2.out',
      stagger: 0.07,
      y: 22,
    });
    expect(
      (groupCall?.[1] as { scrollTrigger?: { trigger?: Element } })?.scrollTrigger?.trigger,
    ).toBe(grid);

    unmount();
    expect(motion.revert).toHaveBeenCalledTimes(1);
    expect(motion.matchMediaRevert).toHaveBeenCalled();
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
    expect(motion.matchMediaRevert).not.toHaveBeenCalled();

    unmount();
    expect(motion.revert).toHaveBeenCalledTimes(1);
    expect(motion.matchMediaRevert).toHaveBeenCalledTimes(1);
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
            <svg>
              <path data-journey-track />
              <path data-journey-progress />
            </svg>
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
                <span data-journey-upload-bar>
                  <i />
                </span>
              </article>
            ))}
            <span data-journey-typing>mitienda.storelite.app</span>
            <i data-journey-caret />
            <span data-journey-sale>Pedido #1042 · S/ 186.00 · Pagado</span>
            <span data-journey-sale>Pedido #1041 · S/ 94.50 · Pagado</span>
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
    const { stepsList, progress, steps } = await renderJourney();

    // GSAP takes over the dimming only after it can animate.
    expect(stepsList?.getAttribute('data-gsap')).toBe('ready');
    expect(progress?.getAttribute('d')).toMatch(/^M /);

    const progressCall = motion.to.mock.calls[0]?.[1] as {
      ratio?: number;
      ease?: string;
      scrollTrigger?: Record<string, unknown>;
    };
    expect(progressCall).toMatchObject({
      ease: 'none',
      ratio: 1,
      scrollTrigger: {
        end: 'top 56%',
        endTrigger: steps[3],
        scrub: 0.55,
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
