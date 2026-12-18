import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * T4 — AuthMotion contract (mirrors LandingMotion after PR #449 fix):
 * - wraps children without hiding them in markup (progressive enhancement)
 * - animates template hooks only under `prefers-reduced-motion: no-preference`
 * - reverts BOTH the gsap.context and its nested gsap.matchMedia context on
 *   unmount (ctx.revert() does not cascade into matchMedia's own context)
 */

const motion = vi.hoisted(() => {
  const revert = vi.fn();
  const tween = (..._args: unknown[]) => ({ kill: vi.fn() });
  const from = vi.fn(tween);
  const fromTo = vi.fn(tween);
  const set = vi.fn();
  const to = vi.fn(tween);
  const timeline = vi.fn(() => ({ to: vi.fn().mockReturnThis(), kill: vi.fn() }));
  const toArray = vi.fn((selector: string, scope?: Element | null) =>
    scope ? Array.from(scope.querySelectorAll(selector)) : [],
  );
  const matchMediaRevert = vi.fn();
  const add = vi.fn((query: string, callback: () => void) => {
    if (window.matchMedia(query).matches) callback();
  });
  const matchMedia = vi.fn(() => ({ add, revert: matchMediaRevert }));
  const context = vi.fn((callback: () => void) => {
    callback();
    return { revert };
  });

  return {
    add,
    context,
    from,
    fromTo,
    matchMedia,
    matchMediaRevert,
    revert,
    set,
    to,
    timeline,
    toArray,
  };
});

vi.mock('gsap', () => ({
  gsap: {
    context: motion.context,
    from: motion.from,
    fromTo: motion.fromTo,
    matchMedia: motion.matchMedia,
    set: motion.set,
    to: motion.to,
    timeline: motion.timeline,
    utils: { toArray: motion.toArray },
  },
}));

function matchesQuery(query: string, reduced: boolean) {
  if (query.includes('no-preference')) return !reduced;
  if (query.includes('reduce')) return reduced;
  return false;
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: matchesQuery(query, reduced),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }) as unknown as MediaQueryList,
  );
}

async function importComponent() {
  const mod = await import('../components/AuthMotion');
  return mod.default;
}

beforeEach(() => {
  Object.values(motion).forEach((fn) => fn.mockClear());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AuthMotion — template motion (T4)', () => {
  it('renders children without hiding them in markup', async () => {
    stubReducedMotion(false);
    const AuthMotion = await importComponent();

    render(
      <AuthMotion>
        <p>visible content</p>
      </AuthMotion>,
    );

    expect(screen.getByText('visible content')).toBeVisible();
  });

  it('animates the template title lines and hanging tags when motion is allowed', async () => {
    stubReducedMotion(false);
    const AuthMotion = await importComponent();

    const { container } = render(
      <AuthMotion>
        <span data-auth-title-line>line</span>
        <div data-auth-tag="tienda">tag</div>
      </AuthMotion>,
    );

    expect(container.querySelector('[data-auth-title-line]')).not.toBeNull();
    expect(motion.from).toHaveBeenCalled();
    expect(motion.to).toHaveBeenCalled();
  });

  it('leaves content static for reduced-motion visitors', async () => {
    stubReducedMotion(true);
    const AuthMotion = await importComponent();

    render(
      <AuthMotion>
        <span data-auth-title-line>line</span>
      </AuthMotion>,
    );

    expect(motion.from).not.toHaveBeenCalled();
    expect(motion.to).not.toHaveBeenCalled();
  });

  it('reverts the GSAP context and the nested matchMedia context on unmount', async () => {
    stubReducedMotion(false);
    const AuthMotion = await importComponent();

    const { unmount } = render(<AuthMotion>content</AuthMotion>);
    expect(motion.revert).not.toHaveBeenCalled();
    expect(motion.matchMediaRevert).not.toHaveBeenCalled();

    unmount();
    expect(motion.revert).toHaveBeenCalledTimes(1);
    expect(motion.matchMediaRevert).toHaveBeenCalledTimes(1);
  });

  it('keeps the template idle loops: awning breeze and hanging-tag swing', async () => {
    stubReducedMotion(false);
    const AuthMotion = await importComponent();

    render(
      <AuthMotion>
        <i data-auth-awning-stripe />
        <div data-auth-tag="tienda">tag</div>
      </AuthMotion>,
    );

    // Template @keyframes breeze (awning) + idle/wobble (tags) are infinite.
    const looping = [...motion.to.mock.calls, ...motion.fromTo.mock.calls].filter((call) => {
      const options = call[call.length - 1] as Record<string, unknown> | undefined;
      return options?.repeat === -1;
    });
    expect(looping.length).toBeGreaterThanOrEqual(2);
    expect(motion.to).toHaveBeenCalled();
  });

  it('does not start idle loops for reduced-motion visitors', async () => {
    stubReducedMotion(true);
    const AuthMotion = await importComponent();

    render(
      <AuthMotion>
        <i data-auth-awning-stripe />
        <div data-auth-tag="tienda">tag</div>
      </AuthMotion>,
    );

    expect(motion.to).not.toHaveBeenCalled();
  });
});
