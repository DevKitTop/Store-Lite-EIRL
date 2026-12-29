import { db } from '@/core/database/client';
import { webhookEvents } from '@/core/database/schema';
import { and, eq, lte } from 'drizzle-orm';

const WEBHOOK_DEDUP_TTL_MS = 10 * 60 * 1000;
const seenInMemory = new Map<string, number>();

function isTestEnv() {
  // Production NEVER uses the in-memory fallback: a production run must always
  // go through the shared DB claim (and fail closed when the DB is unavailable).
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
}

function cleanupMem(now: number) {
  for (const [k, exp] of seenInMemory.entries()) {
    if (exp <= now) seenInMemory.delete(k);
  }
}

/**
 * Raised when a webhook event could not be claimed because the shared dedup
 * store is unavailable. Callers MUST fail closed (retryable 5xx) instead of
 * processing the event: an unclaimable event can be a duplicate.
 */
export class WebhookDedupUnavailableError extends Error {
  constructor(message = 'Webhook dedup store unavailable') {
    super(message);
    this.name = 'WebhookDedupUnavailableError';
  }
}

function claimInMemory(eventId: string): boolean {
  const now = Date.now();
  cleanupMem(now);
  if (seenInMemory.has(eventId)) return false;
  seenInMemory.set(eventId, now + WEBHOOK_DEDUP_TTL_MS);
  return true;
}

/**
 * Atomically claims a webhook event in the shared DB store.
 *
 * Fail-closed contract:
 *  - 1 row returned by `INSERT ... ON CONFLICT DO NOTHING RETURNING` means the
 *    caller owns the event and may process it.
 *  - 0 rows means the event was already claimed (duplicate) => `false`.
 *  - any DB error throws `WebhookDedupUnavailableError`: the caller must NOT
 *    process the event (there is no in-memory fallback in production).
 *
 * Test environments (`VITEST` / `NODE_ENV=test`) use a process-local map so
 * unit tests do not need a live database; duplicate semantics are identical.
 */
export async function claimWebhookEvent(eventId: string, eventType?: string): Promise<boolean> {
  if (isTestEnv()) {
    return claimInMemory(eventId);
  }

  const d = db as unknown as {
    insert?: (table: typeof webhookEvents) => {
      values: (v: unknown) => {
        onConflictDoNothing: () => { returning: (cols: unknown) => Promise<unknown> };
      };
    };
    delete?: (table: typeof webhookEvents) => { where: (cond: unknown) => Promise<unknown> };
  };

  if (typeof d?.insert !== 'function') {
    throw new WebhookDedupUnavailableError('Database insert is not available');
  }

  try {
    // A stale claim (past its TTL) must not suppress a fresh delivery that
    // reuses the same fallback key. Remove only the expired row first.
    if (typeof d.delete === 'function') {
      await d
        .delete(webhookEvents)
        .where(and(eq(webhookEvents.eventId, eventId), lte(webhookEvents.expiresAt, new Date())));
    }

    const rows = await d
      .insert(webhookEvents)
      .values({
        eventId,
        eventType: eventType ?? null,
        expiresAt: new Date(Date.now() + WEBHOOK_DEDUP_TTL_MS),
      })
      .onConflictDoNothing()
      .returning({ eventId: webhookEvents.eventId });

    return Array.isArray(rows) && rows.length === 1;
  } catch (error) {
    throw new WebhookDedupUnavailableError(
      error instanceof Error ? error.message : 'Unknown dedup store error',
    );
  }
}

/**
 * Releases a previously claimed event so a retryable handler failure can be
 * reprocessed. Best-effort: if the release fails, the claim expires naturally.
 */
export async function releaseWebhookEventClaim(eventId: string): Promise<void> {
  if (isTestEnv()) {
    seenInMemory.delete(eventId);
    return;
  }
  try {
    const d = db as unknown as {
      delete?: (table: typeof webhookEvents) => { where: (cond: unknown) => Promise<unknown> };
    };
    if (typeof d?.delete === 'function') {
      await d.delete(webhookEvents).where(eq(webhookEvents.eventId, eventId));
    }
  } catch {
    // Expiry handles a failed release; never throw from a cleanup path.
  }
}

export async function tryClaimWebhookEvent(eventId: string, eventType?: string): Promise<boolean> {
  return claimWebhookEvent(eventId, eventType);
}

export async function isWebhookEventProcessed(eventId: string): Promise<boolean> {
  if (isTestEnv()) {
    const now = Date.now();
    cleanupMem(now);
    return seenInMemory.has(eventId);
  }
  const d = db as typeof db & {
    query?: { webhookEvents?: { findFirst?: (args: unknown) => Promise<unknown> } };
  };
  if (!d?.query?.webhookEvents?.findFirst) {
    return false;
  }
  try {
    const row = (await d.query.webhookEvents.findFirst({
      where: (t: typeof webhookEvents, { eq: eqFn }: { eq: typeof eq }) => eqFn(t.eventId, eventId),
      columns: { eventId: true, expiresAt: true },
    })) as { eventId: string; expiresAt: Date } | undefined;
    if (!row) return false;
    return row.expiresAt > new Date();
  } catch {
    // Reading the dedup store is not authoritative; the claim path is.
    return false;
  }
}
