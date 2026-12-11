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
          gsap.from(Array.from(hero.children), {
            autoAlpha: 0,
            delay: 0.08,
            duration: 0.72,
            ease: 'power3.out',
            stagger: 0.085,
            y: 18,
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

        ScrollTrigger.refresh();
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
