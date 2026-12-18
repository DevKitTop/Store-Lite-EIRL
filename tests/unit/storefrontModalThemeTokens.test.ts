import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
// eslint-disable-next-line security/detect-non-literal-fs-filename
const read = (path: string) => readFileSync(join(root, path), 'utf8');

describe('storefront modal theme tokens (S3)', () => {
  it('checkout loading overlay uses MD3 tokens instead of literal colors', () => {
    const source = read('app/[slug]/(app)/components/Checkout.tsx');
    expect(source).not.toMatch(/rgba\(255,\s*255,\s*255,\s*0\.95\)/);
    expect(source).not.toMatch(/#E5E7EB|#0061A4|#111827|#6B7280/);
    expect(source).toContain('--md-sys-color-on-surface-variant');
  });

  it('payment instructions use MD3 tokens in every inline color', () => {
    const source = read('app/[slug]/(app)/components/PaymentInstructionsView.tsx');
    expect(source).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
  });

  it('floating chat fab uses theme colors for its gradient and shadows', () => {
    const css = read('app/[slug]/(app)/components/FloatingChatFab.module.css');
    expect(css).not.toMatch(/#8a63f7|rgba\(103,\s*80,\s*164/);
    expect(css).toContain('var(--md-sys-color-on-primary)');
  });

  it('switch business modal scrim uses the scrim token', () => {
    const source = read('src/shared/components/ui/feedback/SwitchBusinessModal.tsx');
    expect(source).toContain('rgba(var(--md-sys-color-scrim-rgb, 0, 0, 0), 0.5)');
  });

  it('action modals use MD3 tokens for the textarea border and success icon', () => {
    const source = read('app/[slug]/(app)/order/[token]/ActionModals.tsx');
    expect(source).not.toMatch(/#ccc|#4CAF50/);
    expect(source).toContain('var(--md-sys-color-outline-variant)');
    expect(source).toContain('var(--md-sys-color-primary)');
  });

  it('overlay scrims use the MD3 scrim token', () => {
    for (const path of [
      'app/[slug]/(app)/components/Checkout.module.css',
      'app/[slug]/(app)/order/[token]/FlowModals.css',
      'app/[slug]/(app)/dashboard/components/OrderModal.module.css',
    ]) {
      expect(read(path)).toMatch(/rgba\(var\(--md-sys-color-scrim-rgb, 0, 0, 0\), 0\./);
    }
  });

  it('user menu dropdown has theme-aware CSS rules inside the overlay portal', () => {
    const css = read('src/styles/components/sidebar.css');
    expect(css).toContain('.sidebar__user-dropdown');
    expect(css).toContain('var(--sidebar-bg)');
    expect(css).toContain('var(--sidebar-divider-color)');
  });
});
