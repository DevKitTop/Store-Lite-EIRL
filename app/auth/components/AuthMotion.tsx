'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * T4 — GSAP motion layer for /auth, translated from the template's CSS
 * @keyframes (drop, breeze, up, fade, slide, swing, idle, draw, drift).
 *
 * Motion is a progressive enhancement: children are always server/client
 * rendered untouched. `gsap.matchMedia()` owns its own nested context, so it
 * is created OUTSIDE the outer gsap.context and reverted explicitly alongside
 * it (same discipline as LandingMotion after PR #449). A missing revert keeps
 * infinite tweens attached to detached DOM after client-side navigation.
 */
/** Template keyframes, translated to GSAP for the no-preference branch.
 *  Colors are never hardcoded here — the stylesheet maps template roles
 *  (blue, sun, stripe) to the project's existing theme tokens. */
function setupTemplateMotion(root: HTMLElement) {
  // Awning: CSS `drop` followed by `breeze` (template: 5s infinite).
  const stripes = gsap.utils.toArray<HTMLElement>('[data-auth-awning-stripe]', root);
  if (stripes.length > 0) {
    gsap.fromTo(
      stripes,
      { scaleY: 0 },
      {
        duration: 0.7,
        ease: 'back.out(1.5)',
        scaleY: 1,
        stagger: 0.055,
        transformOrigin: 'top',
      },
    );
    gsap.to(stripes, {
      duration: 5,
      ease: 'sine.inOut',
      scaleY: 0.93,
      stagger: 0.18,
      transformOrigin: 'top',
      repeat: -1,
      yoyo: true,
      delay: 1,
    });
  }

  // Headline: chunks flow as one continuous line, so fade the line in as a
  // unit (transforms don't apply to inline elements, so no per-line rise).
  const lines = gsap.utils.toArray<HTMLElement>('[data-auth-title-line]', root);
  if (lines.length > 0) {
    gsap.from(lines, {
      duration: 0.9,
      ease: 'power3.out',
      autoAlpha: 0,
    });
  }

  // Supporting copy and buttons fade / slide in.
  const eyebrow = root.querySelector<HTMLElement>('[data-auth-eyebrow]');
  if (eyebrow) gsap.from(eyebrow, { autoAlpha: 0, duration: 0.8, y: 10 });

  const buttons = gsap.utils.toArray<HTMLElement>('[data-auth-provider]', root);
  if (buttons.length > 0) {
    gsap.from(buttons, {
      autoAlpha: 0,
      duration: 0.6,
      ease: 'power2.out',
      stagger: 0.1,
      x: -18,
    });
  }

  // Hanging tags: `swing` entrance + `idle` loop (template: 7s alternate).
  // The resting rotation stays in CSS so the loop oscillates around it.
  const tags = gsap.utils.toArray<HTMLElement>('[data-auth-tag]', root);
  if (tags.length > 0) {
    gsap.from(tags, {
      autoAlpha: 0,
      duration: 1.8,
      ease: 'elastic.out(1, 0.6)',
      stagger: 0.15,
      yPercent: -40,
    });
    gsap.to(tags, {
      duration: 7,
      ease: 'sine.inOut',
      rotation: (index: number) => (index % 2 === 0 ? 2.5 : -2.5),
      stagger: 0.15,
      repeat: -1,
      yoyo: true,
      delay: 3.4,
    });
  }

  // Template `drift`: the dotted field behind the product panel scrolls
  // slowly and forever. Only the no-preference branch ever sees this.
  const dotField = root.querySelector<HTMLElement>('[data-auth-dot-field]');
  if (dotField) {
    gsap.to(dotField, {
      duration: 24,
      ease: 'none',
      backgroundPosition: '26px 26px',
      repeat: -1,
    });
  }

  // Checklist rows appear and draw their check marks.
  const checks = gsap.utils.toArray<HTMLElement>('[data-auth-check]', root);
  if (checks.length > 0) {
    gsap.from(checks, {
      autoAlpha: 0,
      duration: 0.6,
      stagger: 0.18,
      y: 8,
    });
    const icons = gsap.utils.toArray<HTMLElement>(
      '[data-auth-check] .material-symbols-rounded',
      root,
    );
    if (icons.length > 0) gsap.from(icons, { autoAlpha: 0, duration: 0.5, stagger: 0.18 });
  }
}

export default function AuthMotion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // matchMedia is absent in SSR-like/jsdom environments. Motion is a
    // progressive enhancement: without it, content simply stays static.
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const media = gsap.matchMedia();
    const ctx = gsap.context(() => {
      media.add('(prefers-reduced-motion: no-preference)', () => setupTemplateMotion(root), root);

      media.add('(prefers-reduced-motion: reduce)', () => {});
    }, root);

    return () => {
      ctx.revert();
      media.revert();
    };
  }, []);

  return (
    <div ref={rootRef} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}
