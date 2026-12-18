import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const pageCss = readFileSync(join(moduleDir, '../page.module.css'), 'utf-8');
const panelCss = readFileSync(join(moduleDir, '../components/MarketingPanel.module.css'), 'utf-8');
const toggleCss = readFileSync(join(moduleDir, '../components/ThemeToggle.module.css'), 'utf-8');
const customerCss = readFileSync(join(moduleDir, '../customer/page.module.css'), 'utf-8');
const checkboxCss = readFileSync(
  join(moduleDir, '../../../src/features/auth/ConsentCheckbox.module.css'),
  'utf-8',
);

const shellBlock = pageCss.match(/\.authShell\s*\{([^}]*)\}/)?.[1] ?? '';

describe('auth palette — synchronized with the landing tokens', () => {
  it('imports the landing design tokens as the single source of truth', () => {
    expect(pageCss).toContain("@import '../(main)/home/tokens.css';");
  });

  it('maps the shell roles to the landing --color-* tokens instead of MD3 palette values', () => {
    expect(shellBlock).toContain('--blue: var(--color-primary');
    expect(shellBlock).toContain('--bg: var(--color-bg');
    expect(shellBlock).toContain('--ink: var(--color-text,');
    expect(shellBlock).toContain('--mute: var(--color-text-muted');
    expect(shellBlock).toContain('--line: var(--color-border');
    expect(shellBlock).toContain('--btn: var(--color-surface');
    expect(shellBlock).not.toContain('--md-sys-color-');
  });

  it('does not override the shell with a hardcoded dark palette', () => {
    expect(pageCss).not.toMatch(/html\[data-theme='dark'\]\s+\.authShell/);
    expect(pageCss).not.toContain('#0c1024');
  });

  it('paints the marketing panel with the landing brand gradient in both themes', () => {
    const panelBlock = panelCss.match(/\.panel\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(panelBlock).toContain('var(--gradient-primary');
    expect(panelCss).not.toContain('--md-sys-color-primary');
    expect(panelCss).not.toContain('#1a2bc4');
  });

  it('keeps the hanging cards on the landing light text palette', () => {
    expect(panelCss).toMatch(/\.featureCard\s*\{[^}]*color: #111827/);
    expect(panelCss).toMatch(/\.featureCard p\s*\{[^}]*color: #6b7280/);
  });

  it('uses the landing primary for the toggle focus ring', () => {
    expect(toggleCss).not.toContain('--md-sys-color-primary');
    expect(toggleCss).toMatch(/\.toggle:focus-visible\s*\{[^}]*var\(--color-primary/);
  });

  it('runs the customer auth popup on the landing tokens and theme switch', () => {
    expect(customerCss).toContain("@import '../../(main)/home/tokens.css';");
    expect(customerCss).not.toContain('--md-sys-color-');
    expect(customerCss).not.toContain('prefers-color-scheme: dark');
    expect(customerCss).toContain('var(--color-bg');
    expect(customerCss).toContain('var(--gradient-primary');
    expect(customerCss).toContain('var(--font-plain');
  });

  it('styles the shared consent checkbox with the landing palette', () => {
    expect(checkboxCss).not.toContain('--md-sys-color-');
    expect(checkboxCss).not.toContain('prefers-color-scheme: dark');
    expect(checkboxCss).toContain('var(--color-primary');
    expect(checkboxCss).toContain('var(--color-text-muted');
  });
});
