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
/** Template keyframes, translated to GSAP for the no-preference branch. */
function setupTemplateMotion(root: HTMLElement) {
  // Awning: striped canopy drops in and gently breathes.
  const stripes = gsap.utils.toArray<HTMLElement>('[data-auth-awning-stripe]', root);
  if (stripes.length > 0) {
    gsap.fromTo(
      stripes,
      { scaleY: 0 },
      {
        duration: 0.7,
        ease: 'back.out(1.5)',
        repeat: -1,
        repeatDelay: 4.3,
        scaleY: 1,
        stagger: 0.055,
        transformOrigin: 'top',
        yoyo: true,
      },
    );
  }

  // Headline lines rise into place in order.
  const lines = gsap.utils.toArray<HTMLElement>('[data-auth-title-line]', root);
  if (lines.length > 0) {
    gsap.from(lines, {
      duration: 0.9,
      ease: 'power3.out',
      stagger: 0.12,
      yPercent: 115,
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

  // Hanging tags swing in and idle.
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
      repeat: -1,
      rotation: (index: number) => (index % 2 === 0 ? 2.5 : -2.5),
      stagger: 0.15,
      yoyo: true,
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
