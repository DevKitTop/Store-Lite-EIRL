import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = () => readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');

function rule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing CSS rule: ${selector}`);
  return source.slice(start, source.indexOf('}', start));
}

describe('storage template toolbar and table shape', () => {
  it('uses template surfaces and radii for the table card', () => {
    const source = css();
    const content = rule(source, '.storage-content');

    expect(content).toContain('background-color: var(--md-sys-color-surface)');
    expect(content).toContain('border: 1px solid var(--md-sys-color-outline-variant)');
    expect(content).toContain('border-radius: 24px');
  });

  it('uses template toolbar search and select tokens', () => {
    const source = css();

    const searchBox = rule(source, '.search-box');

    expect(searchBox).toContain(
      '--md-outlined-text-field-outline-color: var(--md-sys-color-outline)',
    );
    expect(searchBox).toContain('--md-outlined-text-field-container-shape: 14px');
    expect(rule(source, '.filters-container')).toContain('gap: 0.75rem');
  });

  it('uses template header row background and uppercase labels', () => {
    const source = css();
    const header = rule(source, '.storage-table thead th');
    const cell = rule(source, '.storage-table th');

    expect(header).toContain('background-color: var(--md-sys-color-surface-container)');
    expect(cell).toContain('font-size: 0.6875rem');
    expect(cell).toContain('color: var(--md-sys-color-on-surface-variant)');
  });

  it('uses template row separators and tokenized selection', () => {
    const source = css();
    const cell = rule(source, '.storage-table td');

    expect(cell).toContain('border-bottom: 1px solid var(--md-sys-color-outline-variant)');
    expect(source).toContain('accent-color: var(--md-sys-color-primary)');
  });

  it('uses neutral tokens for product codes and warning tokens for descriptive badges', () => {
    const source = css();

    expect(rule(source, '.product-code')).toContain(
      'color: var(--md-sys-color-on-surface-variant)',
    );
    expect(rule(source, '.product-code')).not.toContain('background:');
    expect(rule(source, '.product-image-missing')).toContain(
      'background: var(--md-sys-color-warning-container)',
    );
    expect(rule(source, '.product-image-missing')).toContain('color: var(--md-sys-color-warning)');
  });

  it('uses template pagination active state', () => {
    const source = css();
    const active = rule(source, '.page-btn.active');

    expect(active).toContain('background-color: var(--md-sys-color-primary)');
    expect(active).toContain('color: var(--md-sys-color-on-primary)');
  });
});
