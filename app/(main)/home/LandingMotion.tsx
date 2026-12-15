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
  const track = journey.querySelector<HTMLElement>('[data-journey-track]');
  const progress = journey.querySelector<HTMLElement>('[data-journey-progress]');
  const head = journey.querySelector<HTMLElement>('[data-journey-head]');
  const markers = steps.map((step) => step.querySelector<HTMLElement>('[data-journey-marker]'));
  const count = journey.querySelector<HTMLElement>('[data-journey-count]');
  const floatTitle = journey.querySelector<HTMLElement>('[data-journey-float-title]');
  const floatCopy = journey.querySelector<HTMLElement>('[data-journey-float-copy]');
  const label = journey.querySelector<HTMLElement>('[data-journey-label]');

  /** Centre of a marker circle, measured from the top of the steps list. */
  const markerCenter = (index: number) => {
    const step = steps.at(index);
    const marker = markers.at(index);
    if (!step || !marker) return 0;
    return step.offsetTop + marker.offsetTop + marker.offsetHeight / 2;
  };

  /**
   * The rail must start and end exactly at the first and last marker centres,
   * otherwise the line dangles below step 04 (or stops short of it). Geometry
   * is re-measured on every ScrollTrigger refresh so resizes stay aligned.
   */
  const syncRail = () => {
    if (!stepsList) return;
    const first = markerCenter(0);
    const last = markerCenter(steps.length - 1);
    const bottom = Math.max(0, stepsList.offsetHeight - last);
    [track, progress].forEach((rail) => {
      if (!rail) return;
      rail.style.top = `${first}px`;
      rail.style.bottom = `${bottom}px`;
    });
    if (head) head.style.top = `${first}px`;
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
  };

  syncRail();
  stepsList?.setAttribute('data-gsap', 'ready');
  if (progress) gsap.set(progress, { scaleY: 0 });
  if (head) gsap.set(head, { opacity: 0, y: 0 });
  activate(0);

  const lastStep = steps[steps.length - 1];
  const railScroll = {
    end: 'top 56%',
    endTrigger: lastStep,
    invalidateOnRefresh: true,
    onRefresh: syncRail,
    scrub: 0.55,
    start: 'top 56%',
    trigger: stepsList,
  };

  // The fill grows with the scroll and reaches step 04 exactly when it lights up.
  if (progress && stepsList && lastStep) {
    gsap.to(progress, { ease: 'none', scaleY: 1, scrollTrigger: railScroll });
  }

  // A soft head rides the leading edge so the rail reads as drawn, not stamped.
  if (head && stepsList && lastStep) {
    gsap.fromTo(
      head,
      { opacity: 0, y: 0 },
      {
        ease: 'none',
        opacity: 1,
        y: () => Math.max(0, markerCenter(steps.length - 1) - markerCenter(0)),
        scrollTrigger: railScroll,
      },
    );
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
    activate(0);
    if (progress) gsap.set(progress, { scaleY: 1 });
    [track, progress, head].forEach((rail) => {
      rail?.style.removeProperty('top');
      rail?.style.removeProperty('bottom');
    });
  };
}

/** Builds a single cleanup callback without nesting another function here. */
function combinedCleanup(...cleanups: (undefined | (() => void))[]) {
  return () => cleanups.forEach((cleanup) => cleanup?.());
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
 * Animates the Hero visual stage (dashboard bars, floating cards, and cycling
 * notification toasts) under `prefers-reduced-motion: no-preference`.
 */
function setupHeroVisuals(root: HTMLElement) {
  const shimmer = root.querySelector<HTMLElement>('[data-hero-shimmer]');
  if (shimmer) {
    gsap.fromTo(
      shimmer,
      { left: '-60%' },
      {
        duration: 3.6,
        ease: 'sine.inOut',
        left: '130%',
        repeat: -1,
        repeatDelay: 4.5,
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

  const floats = gsap.utils.toArray<HTMLElement>('[data-hero-float]', root);
  floats.forEach((card, index) => {
    const duration = Number(card.dataset.heroFloat) || 9;
    gsap.to(card, {
      delay: index === 1 ? -3 : 0,
      duration,
      ease: 'sine.inOut',
      repeat: -1,
      y: -4,
      yoyo: true,
    });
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

    const ctx = gsap.context(() => {
      const media = gsap.matchMedia();

      media.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>(HERO_ATTR, root).forEach((hero) => {
          const isVisualStage = hero.querySelector('[data-hero-float]') !== null;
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

        ScrollTrigger.refresh();

        return combinedCleanup(journeyCleanup, marqueeCleanup);
      });

      // Reduced motion: content is already visible in the markup, so there is
      // nothing to animate. The empty branch keeps the media query explicit.
      media.add('(prefers-reduced-motion: reduce)', () => {});
    }, root);

    return () => {
      ctx.revert();
    };
  }, []);

  return <main ref={rootRef}>{children}</main>;
}
