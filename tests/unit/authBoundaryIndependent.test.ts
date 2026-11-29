// =====================================================
// INDEPENDENT AUTH-BOUNDARY PROBES
// =====================================================
// These probes were authored from the specification, not from the
// implementation, so they pin the observable auth boundary independently of
// the regression tests written alongside the fix.
// =====================================================

import type * as RL from '@/lib/rateLimit';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const getUser = vi.hoisted(() => vi.fn());
const rate = vi.hoisted(() => vi.fn());

vi.mock('@supabase/ssr', () => ({ createServerClient: vi.fn(() => ({ auth: { getUser } })) }));
vi.mock('@/lib/rateLimit', async (io) => ({ ...(await io<RL>()), checkRateLimitAsync: rate }));
vi.mock('@/config/env', () => ({
  env: {
    featureSubdomainRewrite: true,
    nextPublicAppUrl: 'https://storelite.app',
    sharedCookieDomain: null,
  },
}));

import {
  shouldRedirectAuthenticatedFromAuth as auth,
  getActiveBusinessDashboardPath as dash,
  shouldRedirectFromOtherBusinessAdmin as other,
} from '@/lib/middleware/routeProtection';
import proxy from '../../proxy';

const req = (path: string, host = 'storelite.app', cookie?: string) =>
  new NextRequest(`https://${host}${path}`, { headers: cookie ? { cookie } : undefined });
const signIn = () => getUser.mockResolvedValue({ data: { user: { id: 'u' } } });

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: null } });
  rate.mockResolvedValue({ allowed: true, resetInMs: 60_000 });
});

describe('independent auth-boundary probes', () => {
  test('S1 auth exact/child + exemptions', () => {
    expect(auth('/auth')).toBe(true);
    expect(auth('/auth/unknown/deep')).toBe(true);
    for (const p of [
      '/auth/callback',
      '/auth/callback/next',
      '/auth/chat-callback',
      '/auth/customer',
      '/auth/chat-popup',
      '/authenticate',
      '/authx',
    ]) {
      expect(auth(p)).toBe(false);
    }
  });

  test('S3 malformed slug rejected', () => {
    for (const bad of [
      '',
      'foo?x=1',
      'foo#x',
      'foo/bar',
      '//evil',
      'foo%2fbar',
      'FOO',
      '-foo',
      'foo-',
      'a'.repeat(64),
    ]) {
      expect(dash(bad)).toBeNull();
      expect(other('/tienda2/dashboard', bad)).toBe(false);
    }
    expect(dash('tienda1')).toBe('/tienda1/dashboard');
  });

  test('S2 only seller routes bounce', () => {
    expect(other('/tienda2/dashboard', 'tienda1')).toBe(true);
    expect(other('/tienda2/settings/team', 'tienda1')).toBe(true);
    for (const p of [
      '/tienda1/dashboard',
      '/dashboard',
      '/tienda2',
      '/tienda2/product/a/b',
      '/tienda2/order/verify/1',
      '/tienda2/terminos',
    ]) {
      expect(other(p, 'tienda1')).toBe(false);
    }
  });

  test.each(['/auth', '/auth/login', '/auth/unknown/deep'])(
    'S1 authenticated %s -> 302 /',
    async (p) => {
      signIn();

      const r = await proxy(req(p));

      expect(r.status).toBe(302);
      expect(new URL(r.headers.get('location')!).pathname).toBe('/');
      expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect(r.headers.get('Vary')).toContain('Cookie');
    },
  );

  test.each([
    '/auth/callback?code=abc',
    '/auth/chat-callback',
    '/auth/customer',
    '/auth/chat-popup',
    '/authenticate',
  ])('S1 %s stays reachable', async (p) => {
    signIn();

    const r = await proxy(req(p));

    expect(r.status).not.toBe(302);
    expect(r.headers.get('location')).toBeNull();
  });

  test('S2 cross-storefront and tenant rewrite', async () => {
    signIn();

    for (const [path, host] of [
      ['/tienda2/dashboard', 'storelite.app'],
      ['/dashboard', 'tienda2.storelite.app'],
    ]) {
      const r = await proxy(req(path, host, 'selected_business_slug=tienda1'));

      expect(r.status).toBe(302);
      expect(new URL(r.headers.get('location')!).pathname).toBe('/tienda1/dashboard');
    }
  });

  test.each(['/tienda2', '/tienda2/product/a/b', '/tienda2/order/verify/123', '/tienda2/terminos'])(
    'S2 public %s reachable',
    async (p) => {
      signIn();

      const r = await proxy(req(p, 'storelite.app', 'selected_business_slug=tienda1'));

      expect(r.status).not.toBe(302);
      expect(r.headers.get('location')).toBeNull();
    },
  );

  test('S3 tampered cookie cannot redirect', async () => {
    signIn();

    for (const v of [
      'foo%3Fx%3D1',
      'foo%2fbar',
      '%2F%2Fevil.example.com',
      'Tienda1',
      '-tienda1',
      'a'.repeat(64),
    ]) {
      const r = await proxy(
        req('/tienda2/dashboard', 'storelite.app', `selected_business_slug=${v}`),
      );

      expect(r.status).not.toBe(302);
      expect(r.headers.get('location')).toBeNull();
    }
  });

  test('S4 unchanged root/logged-out/CSP/rate-limit', async () => {
    signIn();

    const a = await proxy(req('/', 'storelite.app', 'selected_business_slug=tienda1'));
    expect(a.status).toBe(307);
    expect(new URL(a.headers.get('location')!).pathname).toBe('/tienda1');
    expect(new URL((await proxy(req('/'))).headers.get('location')!).pathname).toBe('/onboarding');

    getUser.mockResolvedValue({ data: { user: null } });
    expect(
      new URL((await proxy(req('/tienda1/dashboard'))).headers.get('location')!).searchParams.get(
        'redirect',
      ),
    ).toBe('/tienda1/dashboard');
    signIn();

    const d = await proxy(req('/product/abc', 'tienda1.storelite.app'));
    expect(d.headers.get('x-middleware-rewrite')).toContain('/tienda1/product/abc');
    const n = d.headers.get('x-nonce');
    expect(d.headers.get('Content-Security-Policy')).toContain(`'nonce-${n}'`);

    rate.mockResolvedValue({ allowed: false, resetInMs: 5000 });
    expect((await proxy(req('/auth/login'))).status).toBe(429);
  });
});
