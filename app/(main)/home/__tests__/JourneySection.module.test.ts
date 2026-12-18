import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * T6 — `JourneySection.module.css` contract.
 *
 * Values come from the v3 template (`docs/template/store-lite-landing-v3.html`:
 * scroll story 460-639, responsive 641-663) resolved onto the project tokens
 * from `tokens.css`.
 */

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../JourneySection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('JourneySection.module.css — token usage and v3 structure', () => {
  it('imports tokens.css and keeps the section rhythm', () => {
    expect(cssContent).toContain("@import './tokens.css';");
    expect(block('.section')).toContain('padding: 104px 0');
    expect(block('.section')).toContain('overflow: clip');
    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('splits steps and device at .82fr / 1.18fr with a clamped gap', () => {
    const grid = block('.grid');
    expect(grid).toContain('display: grid');
    expect(grid).toContain('grid-template-columns: minmax(310px, 0.82fr) minmax(0, 1.18fr)');
    expect(grid).toContain('gap: clamp(42px, 7.5vw, 104px)');

    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.grid\s*\{[^}]*grid-template-columns: 1fr/,
    );
  });

  it('draws the 2px SVG journey track and the glowing progress path', () => {
    expect(block('.railSvg')).toContain('position: absolute');
    expect(block('.railSvg')).toContain('overflow: visible');

    expect(block('.track')).toContain('stroke: var(--color-border)');
    expect(block('.track')).toContain('stroke-width: 2');

    expect(block('.progress')).toContain('stroke-width: 2.5');
    expect(block('.progress')).toContain('filter: drop-shadow');
  });

  it('dims inactive steps only after GSAP takes over', () => {
    expect(block('.step')).toContain('min-height: 268px');
    expect(block('.step')).toContain('padding: 28px 4px 35px 68px');

    expect(block(".steps[data-gsap='ready'] .step")).toContain('opacity: 0.82');
    expect(block(".steps[data-gsap='ready'] .step[data-state='done']")).toContain('opacity: 0.92');
    expect(block(".steps[data-gsap='ready'] .step[data-state='active']")).toContain('opacity: 1');
    // The closing note needs air below the taller step-04 share card.
    expect(block('.bottomNote')).toContain('margin: 46px auto 0');
    expect(block('.bottomNote')).toContain('background: var(--color-bg)');
  });

  it('renders the 44px marker with a transparent backdrop so the rail wraps around it', () => {
    const marker = block('.marker');
    expect(marker).toContain('width: 44px');
    expect(marker).toContain('height: 44px');
    expect(marker).toContain('border-radius: 50%');
    expect(marker).toContain('background: transparent');
  });

  it('keeps completed numbers glowing and reserves the strongest glow for the active one', () => {
    const done = block(".step[data-state='done'] .marker");
    expect(done).toContain('background: transparent');
    expect(done).toContain('opacity: 0.92');

    const active = block(".step[data-state='active'] .marker");
    expect(active).toContain('background: transparent');
    expect(active).toContain('transform: scale(1.14)');

    expect(block(".step[data-state='active'] .marker span")).toContain('text-shadow:');
    expect(block(".step[data-state='active'] .marker::after")).toContain('opacity: 1');
  });

  it('hides the progress fill and head until GSAP takes over, then wires the rail hooks', () => {
    expect(block('.progress')).toContain('opacity: 0');
    expect(block(".steps[data-gsap='ready'] .progress")).toContain('opacity: 1');

    const head = block('.railHead');
    expect(head).toContain('position: absolute');
    expect(head).toContain('opacity: 0');
    expect(head).toContain('pointer-events: none');
    expect(head).toContain('box-shadow:');
  });

  it('styles the four step minis', () => {
    expect(block('.mini')).toContain('height: 44px');
    expect(block('.mini')).toContain('border-radius: 11px');
    expect(block('.uploadBar')).toContain('background: var(--color-border)');
    expect(block('.uploadBar i')).toContain('background: var(--gradient-primary)');
    expect(block('.shareCard')).toContain('padding: 12px 14px 14px');
    expect(block('.domainBox')).toContain('height: 42px');
    expect(block('.domainText')).toContain('font-size: 13px');
    expect(block('.saleChip')).toContain('opacity: 0');
    expect(block('.saleCheck')).toContain('background: var(--color-primary)');
    expect(block('.saleBody b')).toContain('font-size: 11px');
    expect(block('.saleChip strong')).toContain('font-size: 13px');
    expect(block('.saleChip')).not.toContain('accent-emerald');
    expect(block('.miniPlans span:last-child')).toContain('background: var(--gradient-primary)');
    expect(block('.miniLive')).toContain('max-width: 100%');
  });

  it('pins the device column and frames the laptop screen at 1.43', () => {
    expect(block('.sticky')).toContain('position: sticky');
    expect(block('.sticky')).toContain('top: 104px');
    expect(block('.sticky')).toContain('min-height: 660px');

    const screen = block('.screen');
    expect(screen).toContain('aspect-ratio: 1.43');
    expect(screen).toContain('overflow: hidden');
    expect(screen).toContain('background: #f7f8fc');
  });

  it('stacks the four scenes in one absolute screen with CSS-only switching', () => {
    const scene = block('.scene');
    expect(scene).toContain('position: absolute');
    expect(scene).toContain('inset: 0');
    expect(scene).toContain('opacity: 0');
    expect(scene).toContain('visibility: hidden');

    expect(block(".scene[data-active='true']")).toContain('visibility: visible');
    expect(block('.appbar')).toContain('height: 36px');
  });

  it('lays the plan scene in two cards and the catalog in three stats', () => {
    expect(block('.planCards')).toContain('grid-template-columns: 1fr 1fr');
    expect(block('.planHighlighted')).toContain('border-color: #8b72ec');

    expect(block('.stats')).toContain('grid-template-columns: repeat(3, 1fr)');
    expect(block('.rows')).toContain('display: grid');
  });

  it('frames the phone overlay and the floating cards', () => {
    const phone = block('.phone');
    expect(phone).toContain('width: 142px');
    expect(phone).toContain('height: 278px');
    expect(phone).toContain('transform: rotate(4deg)');

    expect(block('.floatLeft')).toContain('bottom: 90px');
    expect(block('.floatRight')).toContain('top: 87px');
    expect(block(".dots i[data-active='true']")).toContain('width: 20px');
  });

  it('collapses to one column and hides the phone on small screens', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.phone\s*\{\s*display: none;/,
    );
    expect(cssContent).toMatch(/@media \(max-width: 1050px\)\s*\{[\s\S]*?min-height: 570px/);
  });

  it('lets the step column shrink and scales content on narrow screens', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.steps\s*\{[^}]*min-width: 0/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.miniUpload\s*\{[^}]*max-width: 100%/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.heading\s*\{[^}]*font-size: clamp\(27px, 8\.5vw, 40px\)/,
    );
  });

  it('disables the transitions when the visitor requests reduced motion', () => {
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.step,[\s\S]*?transition: none;/,
    );
  });
});
