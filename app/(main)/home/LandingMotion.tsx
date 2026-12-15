'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';

/**
 * Shared motion layer for the landing page.
 *
 * Motion is progressive enhancement: the markup never hides content, so the
 * page stays readable without JavaScript and every section remains server
 * rendered. GSAP only runs after hydration, inside a scoped context that is
 * reverted on unmount, and it honours `prefers-reduced-motion`.
 *
 * Markup contract:
 * - `[data-motion-hero]` — its direct children fade/slide in on load.
 * - `[data-motion]` — the block reveals once when it enters the viewport.
 */

const HERO_ATTR = '[data-motion-hero]';
const REVEAL_ATTR = '[data-motion]';
const CARDS_ATTR = '[data-cards-reveal]';
const ACTIVE_ATTR = 'data-active';

type JourneyStepState = 'done' | 'active' | 'upcoming';

/** A step keeps its completed glow once passed; only the current one is live. */
function stepState(index: number, current: number): JourneyStepState {
  if (index < current) return 'done';
  if (index === current) return 'active';
  return 'upcoming';
}

/**
 * T6 — `#como-funciona` scroll story. The progress line grows with the scroll,
 * each step activates the matching laptop scene, and the counter/floats follow.
 * Everything stays hidden behind a journey guard so the other sections never
 * pay for it. The reduced-motion branch leaves the markup exactly as rendered:
 * all four steps readable and scene 1 visible.
 */
function setupJourney(root: HTMLElement): (() => void) | undefined {
  const journey = root.querySelector<HTMLElement>('[data-journey]');
  if (!journey) return undefined;

  const steps = Array.from(journey.querySelectorAll<HTMLElement>('[data-journey-step]'));
  const scenes = Array.from(journey.querySelectorAll<HTMLElement>('[data-journey-scene]'));
  const dots = Array.from(journey.querySelectorAll<HTMLElement>('[data-journey-dot]'));
  const stepsList = journey.querySelector<HTMLElement>('[data-journey-steps]');
  const track = journey.querySelector<SVGPathElement>('[data-journey-track]');
  const progress = journey.querySelector<SVGPathElement>('[data-journey-progress]');
  const head = journey.querySelector<HTMLElement>('[data-journey-head]');
  const markers = steps.map((step) => step.querySelector<HTMLElement>('[data-journey-marker]'));
  const count = journey.querySelector<HTMLElement>('[data-journey-count]');
  const floatTitle = journey.querySelector<HTMLElement>('[data-journey-float-title]');
  const floatCopy = journey.querySelector<HTMLElement>('[data-journey-float-copy]');
  const label = journey.querySelector<HTMLElement>('[data-journey-label]');
  const extras = setupJourneyExtras(root);

  /** Centre of a marker circle, measured from the top of the steps list. */
  const markerCenterX = (index: number) => {
    const step = steps.at(index);
    const marker = markers.at(index);
    if (!step || !marker) return 0;
    return step.offsetLeft + marker.offsetLeft + marker.offsetWidth / 2;
  };

  const markerCenterY = (index: number) => {
    const step = steps.at(index);
    const marker = markers.at(index);
    if (!step || !marker) return 0;
    return step.offsetTop + marker.offsetTop + marker.offsetHeight / 2;
  };

  const railBottomY = () => {
    const lastStep = steps.at(-1);
    if (!lastStep) return markerCenterY(steps.length - 1);
    const paddingBottom = Number.parseFloat(getComputedStyle(lastStep).paddingBottom) || 0;
    return lastStep.offsetTop + lastStep.offsetHeight - paddingBottom;
  };

  let railLength = 0;

  /**
   * Builds a serpentine SVG path that alternates left/right per step and wraps
   * around each marker's outer edge with a semicircular arc so the line never
   * crosses through the numbers.
   */
  const syncRail = () => {
    if (!stepsList || steps.length === 0) return;

    const firstRadius = (markers.at(0)?.offsetWidth ?? 44) / 2;
    const startY = Math.max(0, markerCenterY(0) - firstRadius);
    const endY = railBottomY();
    const firstX = markerCenterX(0);
    const segments: string[] = [`M ${firstX} ${startY}`];

    steps.forEach((step, index) => {
      const cx = markerCenterX(index);
      const cy = markerCenterY(index);
      const mr = (markers.at(index)?.offsetWidth ?? 44) / 2;
      const isRight = step.dataset.side === 'right';
      const sweep = isRight ? 1 : 0;

      // Wrap around the outer side of the step number.
      segments.push(`L ${cx} ${cy - mr}`);
      segments.push(`A ${mr} ${mr} 0 0 ${sweep} ${cx} ${cy + mr}`);

      const nextStep = steps.at(index + 1);
      if (nextStep) {
        const nextX = markerCenterX(index + 1);
        const turnY = nextStep.offsetTop;
        const dx = nextX - cx;
        if (Math.abs(dx) > 24) {
          const dir = Math.sign(dx);
          const r = Math.min(20, Math.abs(dx) / 4, Math.max(4, (turnY - (cy + mr)) / 2));
          segments.push(`L ${cx} ${turnY - r}`);
          segments.push(`Q ${cx} ${turnY} ${cx + dir * r} ${turnY}`);
          segments.push(`L ${nextX - dir * r} ${turnY}`);
          segments.push(`Q ${nextX} ${turnY} ${nextX} ${turnY + r}`);
        }
      } else {
        segments.push(`L ${cx} ${endY}`);
      }
    });

    const d = segments.join(' ');
    track?.setAttribute('d', d);
    if (progress) {
      progress.setAttribute('d', d);
      railLength = typeof progress.getTotalLength === 'function' ? progress.getTotalLength() : 0;
      progress.style.strokeDasharray = `${railLength}`;
      progress.style.strokeDashoffset = `${railLength}`;
    }
  };

  const updateRailFill = (ratio: number) => {
    if (progress && railLength > 0) {
      progress.style.strokeDashoffset = `${railLength * (1 - ratio)}`;
    }
    if (head && progress && railLength > 0 && typeof progress.getPointAtLength === 'function') {
      const pt = progress.getPointAtLength(railLength * ratio);
      gsap.set(head, {
        opacity: ratio > 0.01 ? 1 : 0,
        x: pt.x,
        y: pt.y,
      });
    }
  };

  const activate = (index: number) => {
    steps.forEach((step, i) => {
      step.setAttribute('data-state', stepState(i, index));
      const current = i === index;
      if (current) step.setAttribute(ACTIVE_ATTR, 'true');
      else step.removeAttribute(ACTIVE_ATTR);
      if (current) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
    scenes.forEach((scene, i) => {
      if (i === index) scene.setAttribute(ACTIVE_ATTR, 'true');
      else scene.removeAttribute(ACTIVE_ATTR);
    });
    dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute(ACTIVE_ATTR, 'true');
      else dot.removeAttribute(ACTIVE_ATTR);
    });
    if (count) count.textContent = `PASO 0${index + 1} / 04`;
    if (floatTitle) floatTitle.textContent = steps.at(index)?.dataset.floatTitle ?? '';
    if (floatCopy) floatCopy.textContent = steps.at(index)?.dataset.floatCopy ?? '';
    if (label) label.textContent = steps.at(index)?.dataset.stageLabel ?? '';
    extras.play(index);
  };

  syncRail();
  stepsList?.setAttribute('data-gsap', 'ready');
  updateRailFill(0);
  activate(0);

  const lastStep = steps[steps.length - 1];
  const railState = { ratio: 0 };
  const railScroll = {
    end: 'top 56%',
    endTrigger: lastStep,
    invalidateOnRefresh: true,
    onRefresh: () => {
      syncRail();
      updateRailFill(railState.ratio);
    },
    scrub: 0.55,
    start: 'top 56%',
    trigger: stepsList,
  };

  // The fill and leading glow travel together along the serpentine SVG path.
  if (progress && stepsList && lastStep) {
    gsap.to(railState, {
      ease: 'none',
      onUpdate: () => updateRailFill(railState.ratio),
      ratio: 1,
      scrollTrigger: railScroll,
    });
  }

  steps.forEach((step, index) => {
    ScrollTrigger.create({
      end: 'bottom 56%',
      onEnter: () => activate(index),
      onEnterBack: () => activate(index),
      start: 'top 56%',
      trigger: step,
    });
  });

  return () => {
    stepsList?.removeAttribute('data-gsap');
    extras.stop();
    activate(0);
    if (progress) {
      progress.style.removeProperty('stroke-dasharray');
      progress.style.removeProperty('stroke-dashoffset');
    }
    if (head) gsap.set(head, { clearProps: 'opacity,x,y' });
  };
}

/** Builds a single cleanup callback without nesting another function here. */
function combinedCleanup(...cleanups: (undefined | (() => void))[]) {
  return () => cleanups.forEach((cleanup) => cleanup?.());
}

/**
 * Journey extras (template `#procesos`): the subdomain is typed out one
 * character at a time with a blinking caret, and the paid-order chips below it
 * fade in/out quickly. All decorative and skipped under reduced motion, where
 * the full URL and all chips stay visible in the markup.
 */
function setupJourneyExtras(root: HTMLElement) {
  const uploadBar = root.querySelector<HTMLElement>('[data-journey-upload-bar] i');
  const typed = root.querySelector<HTMLElement>('[data-journey-typing]');
  const caret = root.querySelector<HTMLElement>('[data-journey-caret]');
  const sales = gsap.utils.toArray<HTMLElement>('[data-journey-sale]', root);

  const tweens: (gsap.core.Tween | gsap.core.Timeline)[] = [];
  const stop = () => {
    tweens.splice(0).forEach((tween) => tween.kill());
    if (typed?.dataset.fullText) typed.textContent = typed.dataset.fullText;
  };

  /** Step 2: fill the Excel upload bar once when that step becomes active. */
  const playUpload = () => {
    if (!uploadBar) return;
    tweens.push(
      gsap.fromTo(uploadBar, { width: '12%' }, { duration: 1.6, ease: 'none', width: '100%' }),
    );
  };

  /** Step 4: type the subdomain character-by-character, blink the caret, and cycle ONE paid chip at a time. */
  const playShare = () => {
    if (typed) {
      const fullUrl = typed.dataset.fullText ?? typed.textContent ?? 'mitienda.storelite.app';
      typed.dataset.fullText = fullUrl;
      const state = { count: 0 };
      const resetText = () => {
        state.count = 0;
        typed.textContent = '';
      };
      const typeTl = gsap.timeline({
        onRepeat: resetText,
        onStart: resetText,
        repeat: -1,
        repeatDelay: 0.4,
      });
      typeTl
        .to(state, {
          count: fullUrl.length,
          duration: 2.2,
          ease: `steps(${fullUrl.length})`,
          onUpdate: () => {
            typed.textContent = fullUrl.slice(0, Math.round(state.count));
          },
        })
        .to({}, { duration: 2.4 });
      tweens.push(typeTl);
    }
    if (caret) {
      tweens.push(
        gsap.to(caret, {
          autoAlpha: 0,
          duration: 0.8,
          ease: 'steps(1)',
          repeat: -1,
          yoyo: true,
        }),
      );
    }
    if (sales.length) {
      // All chips start hidden; a repeating timeline floats each one up into
      // place, holds it, then lifts it away while fading — one at a time.
      gsap.set(sales, { autoAlpha: 0, y: 8 });
      const cycle = gsap.timeline({ repeat: -1 });
      sales.forEach((sale) => {
        cycle
          .to(sale, { autoAlpha: 1, duration: 0.35, ease: 'power2.out', y: 0 })
          .to(sale, { autoAlpha: 0, duration: 0.4, ease: 'power2.in', y: -8 }, '+=0.9');
      });
      tweens.push(cycle);
    }
  };

  return {
    /** Called from the journey's `activate(index)`; index is zero-based. */
    play(index: number) {
      stop();
      if (index === 1) playUpload();
      if (index === 3) playShare();
    },
    stop,
  };
}

/**
 * Capability cards (`[data-cards-reveal]`) fade/slide in as a group with a
 * stagger, matching the template's view-timeline reveal. A single ScrollTrigger
 * owns the group so eight cards do not create eight separate triggers; the
 * reduced-motion branch leaves the markup untouched.
 */
function setupCardsReveal(root: HTMLElement): (() => void) | undefined {
  const grid = root.querySelector<HTMLElement>(CARDS_ATTR);
  if (!grid || grid.children.length === 0) return undefined;

  gsap.from(Array.from(grid.children), {
    autoAlpha: 0,
    duration: 0.55,
    ease: 'power2.out',
    scrollTrigger: { once: true, start: 'top 88%', trigger: grid },
    stagger: 0.07,
    y: 22,
  });

  return () => {
    gsap.set(Array.from(grid.children), { clearProps: 'opacity,visibility,transform' });
  };
}

/**
 * Capability-card mini previews (section `#all-included`): drives chart bars, order
 * pipeline chips, chat bubbles, and the out-of-stock pulse through GSAP so
 * landing CSS modules remain free of `@keyframes` and reduced-motion stays
 * declarative.
 */
function setupCardPreviews(root: HTMLElement): (() => void) | undefined {
  const bars = gsap.utils.toArray<HTMLElement>('[data-card-bar]', root);
  const chips = gsap.utils.toArray<HTMLElement>('[data-card-chip]', root);
  const bubbles = gsap.utils.toArray<HTMLElement>('[data-card-bubble]', root);
  const stockPills = gsap.utils.toArray<HTMLElement>('[data-card-stock]', root);

  if (bars.length + chips.length + bubbles.length + stockPills.length === 0) {
    return undefined;
  }

  bars.forEach((bar, index) => {
    gsap.fromTo(
      bar,
      { scaleY: 0.45, transformOrigin: 'bottom' },
      {
        delay: index * -0.45,
        duration: 2.6,
        ease: 'sine.inOut',
        repeat: -1,
        scaleY: 1,
        yoyo: true,
      },
    );
  });

  if (chips.length > 0) {
    const chipTl = gsap.timeline({ repeat: -1 });
    chips.forEach((chip) => {
      chipTl
        .to(chip, {
          borderColor: 'var(--color-primary)',
          boxShadow: 'var(--shadow-glow)',
          duration: 0.35,
          ease: 'power2.out',
          y: -3,
        })
        .to(
          chip,
          {
            clearProps: 'borderColor,boxShadow',
            duration: 0.35,
            ease: 'power2.in',
            y: 0,
          },
          '+=1.3',
        );
    });
  }

  if (bubbles.length > 0) {
    gsap.set(bubbles, { autoAlpha: 0, y: 10 });
    const bubbleTl = gsap.timeline({ repeat: -1, repeatDelay: 1.2 });
    bubbleTl
      .to(bubbles, {
        autoAlpha: 1,
        duration: 0.45,
        ease: 'power2.out',
        stagger: 1.4,
        y: 0,
      })
      .to(bubbles, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, '+=3.5');
  }

  stockPills.forEach((pill) => {
    gsap.fromTo(
      pill,
      { boxShadow: '0 0 0 0 var(--accent-rose-glow)' },
      {
        boxShadow: '0 0 0 5px var(--accent-rose-glow)',
        duration: 1,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
      },
    );
  });

  return () => {
    gsap.set([...bars, ...chips, ...bubbles, ...stockPills], { clearProps: 'all' });
  };
}

/** Pause/resume handlers shared by the marquee listeners. */
function marqueeControls(tween: gsap.core.Tween) {
  return {
    pause: () => tween.pause(),
    resume: () => tween.resume(),
  };
}

/**
 * T1 (payment marquee) — loops the payment-methods track exactly as the
 * animated template does (`translateX(calc(-50% - gap))` over 36s, paused on
 * hover). Implemented with GSAP because the project's CSS contract forbids
 * `@keyframes`; the reduced-motion branch leaves both lists in place.
 */
function setupPaymentMarquee(root: HTMLElement): (() => void) | undefined {
  const viewport = root.querySelector<HTMLElement>('[data-marquee-viewport]');
  const runner = root.querySelector<HTMLElement>('[data-marquee-runner]');
  if (!viewport || !runner) return undefined;

  // Two identical lists + the flex gap make a seamless -50% loop.
  const distance = () => runner.scrollWidth / 2;
  const tween = gsap.fromTo(
    runner,
    { x: 0 },
    { duration: 36, ease: 'none', repeat: -1, x: () => -distance() },
  );

  const { pause, resume } = marqueeControls(tween);
  viewport.addEventListener('pointerenter', pause);
  viewport.addEventListener('pointerleave', resume);
  viewport.addEventListener('focusin', pause);
  viewport.addEventListener('focusout', resume);

  return () => {
    viewport.removeEventListener('pointerenter', pause);
    viewport.removeEventListener('pointerleave', resume);
    viewport.removeEventListener('focusin', pause);
    viewport.removeEventListener('focusout', resume);
    tween.kill();
    gsap.set(runner, { x: 0 });
  };
}

/**
 * Animates the Hero visual stage (dashboard bars and cycling notification
 * toasts) under `prefers-reduced-motion: no-preference`. Devices and order cards
 * stay static like the animated template to avoid sub-pixel text jitter.
 */
function setupHeroVisuals(root: HTMLElement) {
  const shimmer = root.querySelector<HTMLElement>('[data-hero-shimmer]');
  if (shimmer) {
    gsap.fromTo(
      shimmer,
      { left: '-60%' },
      {
        duration: 2.2,
        ease: 'power1.inOut',
        left: '130%',
        repeat: -1,
        repeatDelay: 1.4,
      },
    );
  }

  const win = root.querySelector<HTMLElement>('[data-hero-win]');
  if (win) {
    gsap.fromTo(
      win,
      { '--ang': '0deg' } as gsap.TweenVars,
      {
        '--ang': '360deg',
        duration: 6,
        ease: 'none',
        repeat: -1,
      } as gsap.TweenVars,
    );
  }

  const bars = gsap.utils.toArray<HTMLElement>('[data-hero-bar]', root);
  bars.forEach((bar, index) => {
    gsap.fromTo(
      bar,
      { scaleY: 0.65 },
      {
        delay: index * -0.45,
        duration: 3.2,
        ease: 'sine.inOut',
        repeat: -1,
        scaleY: 1,
        yoyo: true,
      },
    );
  });

  const toasts = gsap.utils.toArray<HTMLElement>('[data-hero-toast]', root);
  if (toasts.length > 1) {
    gsap.set(toasts, { autoAlpha: 0, y: 12 });
    const tl = gsap.timeline({ repeat: -1 });
    toasts.forEach((toast) => {
      tl.to(toast, { autoAlpha: 1, duration: 0.45, ease: 'power2.out', y: 0 })
        .to(toast, { autoAlpha: 1, duration: 3.1 })
        .to(toast, { autoAlpha: 0, duration: 0.4, ease: 'power2.in', y: -8 });
    });
  }
}

export default function LandingMotion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);

    // matchMedia() owns a nested gsap context: ctx.revert() does not cascade
    // into it, so keep the instance outside and revert it explicitly.
    const media = gsap.matchMedia();
    const ctx = gsap.context(() => {
      media.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>(HERO_ATTR, root).forEach((hero) => {
          const isVisualStage = hero.querySelector('[data-hero-win]') !== null;
          const targets = isVisualStage ? hero : Array.from(hero.children);
          gsap.from(targets, {
            autoAlpha: 0,
            delay: isVisualStage ? 0.2 : 0.08,
            duration: 0.72,
            ease: 'power3.out',
            stagger: isVisualStage ? 0 : 0.085,
            y: isVisualStage ? 0 : 18,
          });
        });

        gsap.utils.toArray<HTMLElement>(REVEAL_ATTR, root).forEach((block) => {
          gsap.from(block, {
            autoAlpha: 0,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: { once: true, start: 'top 91%', trigger: block },
            y: 18,
          });
        });

        setupHeroVisuals(root);
        const marqueeCleanup = setupPaymentMarquee(root);
        const journeyCleanup = setupJourney(root);
        const cardsCleanup = setupCardsReveal(root);
        const cardPreviewsCleanup = setupCardPreviews(root);

        ScrollTrigger.refresh();

        return combinedCleanup(journeyCleanup, marqueeCleanup, cardsCleanup, cardPreviewsCleanup);
      });

      // Reduced motion: content is already visible in the markup, so there is
      // nothing to animate. The empty branch keeps the media query explicit.
      media.add('(prefers-reduced-motion: reduce)', () => {});
    }, root);

    return () => {
      ctx.revert();
      media.revert();
    };
  }, []);

  return <main ref={rootRef}>{children}</main>;
}
