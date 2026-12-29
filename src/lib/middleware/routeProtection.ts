// =====================================================
// ROUTE PROTECTION — pure storefront gate decisions
// =====================================================
// Decision module for the logged-out storefront gate in the root proxy.ts.
// Deliberately free of request/response objects and Supabase so the rules can
// be tested in isolation.
//
// The platform-path list is NOT duplicated here: `isPlatformOnlyPath` is
// imported from the pipeline so both layers stay in sync when a platform
// route is added.
//
// The redirect-target sanitizer is NOT defined here either: it lives in
// `@/shared/utils/redirectTarget` so the auth callback can re-validate the
// `?redirect=` param without importing this module — which would drag the
// middleware pipeline, the rate limiter and the env config into that route's
// bundle. Re-exported below to keep a single import surface for the gate.
// =====================================

import { sanitizeRedirectTarget } from '@/shared/utils/redirectTarget';
import { isPlatformOnlyPath } from './proxyPipeline';

export { sanitizeRedirectTarget };

/** `/{slug}/product/...` and `/{slug}/order/...` are public at ANY depth. */
const PUBLIC_PREFIX_SEGMENTS = new Set(['product', 'order']);

/** Public storefront pages that exist exactly at `/{slug}/{page}`. */
const PUBLIC_EXACT_SEGMENTS = new Set([
  'devoluciones',
  'libro-reclamaciones',
  'terminos',
  'privacidad',
  'robots.txt',
  'sitemap.xml',
]);

/**
 * True only for storefront paths (first segment is a tenant slug) that a
 * logged-out visitor must be able to reach. Everything else — including
 * platform paths, which the caller can tell apart because this returns false
 * for them — returns false.
 *
 * NOTE: `/{slug}/order/...` matches by PREFIX on purpose. Order verification
 * lives at `/{slug}/order/verify/{orderNumber}` (4 segments); a segment-count
 * rule would silently lock paying customers out of their own order status.
 *
 * NOTE: static assets such as `/{slug}/robots.txt` also appear here for
 * completeness of the allow-list, although the entry point already skips any
 * path containing a dot before the session layer runs.
 */
export function isPublicStorefrontPath(pathname: string): boolean {
  if (isPlatformOnlyPath(pathname)) return false;

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return false;
  if (segments.length === 1) return true;

  const second = segments[1];
  if (PUBLIC_PREFIX_SEGMENTS.has(second)) return true;
  if (segments.length === 2 && PUBLIC_EXACT_SEGMENTS.has(second)) return true;

  return false;
}

/**
 * Builds the login path for a blocked request: `/auth?redirect=<target>`,
 * where `<target>` is the encoded `pathname + search` of the original URL.
 * The target is sanitized first (defense in depth) and falls back to `/` if
 * it somehow fails validation.
 */
export function buildLoginRedirectPath(originalUrl: URL): string {
  const safeTarget = sanitizeRedirectTarget(`${originalUrl.pathname}${originalUrl.search}`) ?? '/';
  return `/auth?redirect=${encodeURIComponent(safeTarget)}`;
}

/**
 * Auth routes that must stay reachable for an already authenticated user.
 *
 * - `/auth/callback` and `/auth/chat-callback` exchange OAuth codes.
 * - `/auth/customer` and `/auth/chat-popup` power customer-facing popups that
 *   intentionally support signed-in visitors.
 *
 * Everything else under `/auth` is a login/signup surface: an authenticated
 * user must leave it instead of mounting the page, which clears the active
 * business session and exposes account switching.
 */
const AUTH_EXEMPT_PATHS = [
  '/auth/callback',
  '/auth/chat-callback',
  '/auth/customer',
  '/auth/chat-popup',
] as const;

function isExactOrChild(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function shouldRedirectAuthenticatedFromAuth(pathname: string): boolean {
  if (!isExactOrChild(pathname, '/auth')) return false;
  return !AUTH_EXEMPT_PATHS.some((exempt) => isExactOrChild(pathname, exempt));
}

/**
 * Business slugs are DNS-safe by construction (see `src/shared/utils/slugify.ts`).
 * Validating the cookie value before using it in a redirect target prevents a
 * tampered client cookie from smuggling query strings or extra path segments.
 */
const BUSINESS_SLUG_PATTERN = /^[a-z0-9-]+$/;

function isValidBusinessSlug(slug: string | undefined): slug is string {
  if (!slug || slug.length > 63) return false;
  return BUSINESS_SLUG_PATTERN.test(slug) && !slug.startsWith('-') && !slug.endsWith('-');
}

export function getActiveBusinessDashboardPath(selectedSlug: string | undefined): string | null {
  if (!isValidBusinessSlug(selectedSlug)) return null;
  return `/${selectedSlug}/dashboard`;
}

/**
 * Enforces the "one active business at a time" UX rule at the edge.
 *
 * Only seller-only routes of a different storefront are intercepted. Public
 * storefront URLs (product, order tracking, legal pages, storefront home) must
 * stay reachable so customers and shared links are never broken.
 *
 * NOTE: this is UX enforcement, not authorization. The selected slug comes from
 * a client cookie; the app layout still re-resolves membership and permissions
 * server-side for every business.
 */
export function shouldRedirectFromOtherBusinessAdmin(
  pathname: string,
  selectedSlug: string | undefined,
): boolean {
  if (!isValidBusinessSlug(selectedSlug)) return false;
  // Platform-only routes (/admin, /auth, /onboarding, ...) are never seller
  // admin surfaces of another business; bouncing them to the active business
  // dashboard would make them unreachable for a signed-in seller.
  if (isPlatformOnlyPath(pathname)) return false;

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length < 2) return false;
  if (segments[0] === selectedSlug) return false;
  if (isPublicStorefrontPath(pathname)) return false;

  return true;
}
