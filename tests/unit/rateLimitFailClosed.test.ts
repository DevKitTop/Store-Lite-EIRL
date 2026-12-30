// =====================================================
// checkRateLimitFailClosed — security-sensitive limiter
// =====================================================
// Verification actions must share their counters across instances. Unlike
// `checkRateLimitAsync`, `checkRateLimitFailClosed` never falls back to the
// per-instance in-memory map when the shared store is unreachable.
// =====================================================

import { checkRateLimitFailClosed } from '@/lib/rateLimit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { mockShared } = vi.hoisted(() => ({ mockShared: vi.fn() }));

vi.mock('@/core/payments/rateLimitShared', () => ({
  checkRateLimitShared: mockShared,
  resetRateLimitShared: vi.fn(),
}));

const CONFIG = { windowMs: 60_000, maxRequests: 2 };

describe('checkRateLimitFailClosed', () => {
  beforeEach(() => {
    vi.stubEnv('VITEST', 'false');
    vi.stubEnv('NODE_ENV', 'production');
    mockShared.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('returns the shared store result when available', async () => {
    mockShared.mockResolvedValue({ allowed: true, remaining: 1, resetInMs: 30_000 });

    await expect(checkRateLimitFailClosed('kyb-identity:user:u1', CONFIG)).resolves.toEqual({
      allowed: true,
      remaining: 1,
      resetInMs: 30_000,
      unavailable: false,
    });
    expect(mockShared).toHaveBeenCalledWith('kyb-identity:user:u1', CONFIG);
  });

  test('denies with unavailable when the shared store rejects (no in-memory fallback)', async () => {
    mockShared.mockRejectedValue(new Error('db down'));

    await expect(checkRateLimitFailClosed('kyb-identity:user:u1', CONFIG)).resolves.toEqual({
      allowed: false,
      remaining: 0,
      resetInMs: CONFIG.windowMs,
      unavailable: true,
    });
  });

  test('keeps denying while the shared store is down instead of allowing later calls locally', async () => {
    mockShared.mockRejectedValue(new Error('db down'));

    await checkRateLimitFailClosed('kyb-otp-verify:phone:999888777', CONFIG);
    await expect(
      checkRateLimitFailClosed('kyb-otp-verify:phone:999888777', CONFIG),
    ).resolves.toMatchObject({ allowed: false, unavailable: true });
  });
});
