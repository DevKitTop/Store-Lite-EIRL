import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Capability-card animations ported from the animated template:
 * - the card grid staggers its cards in on scroll through the shared GSAP layer
 * - each mini preview animates internally (chart bars, order chips, chat
 *   bubbles, out-of-stock pulse) through the same client motion layer, because
 *   landing CSS modules intentionally contain no @keyframes.
 */
const moduleDir = dirname(fileURLToPath(import.meta.url));
const homeDir = join(moduleDir, '..');
const css = readFileSync(join(homeDir, 'AllIncludedSection.module.css'), 'utf-8');
const component = readFileSync(join(homeDir, 'AllIncludedSection.tsx'), 'utf-8');
const motion = readFileSync(join(homeDir, 'LandingMotion.tsx'), 'utf-8');

describe('AllIncludedSection — card animations', () => {
  it('marks the grid and mini previews with stable animation hooks', () => {
    expect(component).toContain('data-cards-reveal');
    expect(component).toContain('data-card-bar');
    expect(component).toContain('data-card-chip');
    expect(component).toContain('data-card-bubble');
    expect(component).toContain('data-card-stock');
  });

  it('staggers the grouped cards in through GSAP, not one trigger per card', () => {
    expect(motion).toContain('data-cards-reveal');
    expect(motion).toMatch(/stagger:\s*0\.0\d+/);
  });

  it('drives the template mini previews from the GSAP motion layer', () => {
    expect(motion).toContain('setupCardPreviews');
    for (const selector of [
      'data-card-bar',
      'data-card-chip',
      'data-card-bubble',
      'data-card-stock',
    ]) {
      expect(motion).toContain(selector);
    }
  });

  it('keeps the CSS module keyframe-free and reduced-motion safe', () => {
    expect(css).not.toContain('@keyframes');
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });
});
