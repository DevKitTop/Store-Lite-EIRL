import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function readCss(relativePath: string): string {
  // Fixed test fixtures, not user-controlled paths.
  // eslint-disable-next-line security/detect-non-literal-fs-filename
  return readFileSync(join(projectRoot, relativePath), 'utf-8');
}

function ruleBlock(file: string, selector: string): string {
  const selectorAt = file.indexOf(selector);
  expect(selectorAt, `missing selector: ${selector}`).toBeGreaterThanOrEqual(0);
  const openBrace = file.indexOf('{', selectorAt);
  const closeBrace = file.indexOf('}', openBrace);
  return file.slice(openBrace + 1, closeBrace);
}

/**
 * Storefront page cards keep a translucent surface so the store background can
 * show through them. Overlays (sheets, dialogs, popups) inherit those same CSS
 * variables but must paint as solid surfaces, otherwise page content bleeds
 * through them. These tests lock the opaque remap that separates both concerns.
 */
const overlaySurfaces = [
  {
    name: 'shared overlay primitives and portal target',
    path: 'src/styles/components/surfaces.css',
    selector: '#storefront-overlay-root',
  },
  {
    name: 'chat dialog',
    path: 'app/[slug]/(app)/components/ChatDialog.module.css',
    selector: '.dialog',
  },
  {
    name: 'order flow dialogs',
    path: 'app/[slug]/(app)/order/[token]/FlowModals.css',
    selector: '.cf-dialog',
  },
];

describe('storefront overlay surfaces', () => {
  it.each(overlaySurfaces)('make $name opaque from the -rgb channels', ({ path, selector }) => {
    const block = ruleBlock(readCss(path), selector);

    expect(block).toMatch(
      /--md-sys-color-surface:\s*rgb\(var\(--md-sys-color-surface-rgb,\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\)\)/,
    );
    expect(block).toMatch(
      /--md-sys-color-surface-container-low:\s*rgb\(\s*var\(--md-sys-color-surface-container-low-rgb/,
    );
  });
});
