import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  captureMessage: vi.fn(),
  withScope: vi.fn(),
}));

const scope = {
  setLevel: vi.fn(),
  setTag: vi.fn(),
  setExtra: vi.fn(),
};

vi.mock('@/config/env', () => ({
  env: { cronSecret: 'test-cron-secret', securityAlertEmail: 'operator@example.com' },
}));

vi.mock('@/lib/email/resend', () => ({ sendEmail: mocks.sendEmail }));

vi.mock('@/lib/logger', () => ({
  logger: { warn: mocks.warn, error: mocks.error },
  toErrorDetail: (error: unknown) => (error instanceof Error ? error.message : error),
}));

vi.mock('@sentry/nextjs', () => ({
  captureMessage: mocks.captureMessage,
  withScope: mocks.withScope,
}));

import { POST } from '@/app/api/security/new-user/route';
import { env } from '@/config/env';
import {
  formatNewUserAlertEmail,
  parseNewAuthUserPayload,
  sendNewUserSignupAlert,
} from '@/lib/security/newUserSignupAlert';

function alertRequest(body: unknown, options: { bearer?: string } = {}): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.bearer !== undefined) {
    headers.Authorization = `Bearer ${options.bearer}`;
  }
  return new Request('http://localhost/api/security/new-user', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

const EMAIL_PAYLOAD = {
  user_id: 'user-123',
  email: 'new-user@example.com',
  phone: null,
  provider: 'email',
  providers: ['email'],
  created_at: '2026-12-29T10:00:00Z',
  email_confirmed_at: null,
};

describe('parseNewAuthUserPayload', () => {
  it('rejects non-objects and payloads without a user_id', () => {
    expect(parseNewAuthUserPayload(null)).toBeNull();
    expect(parseNewAuthUserPayload('nope')).toBeNull();
    expect(parseNewAuthUserPayload({ email: 'a@b.com' })).toBeNull();
    expect(parseNewAuthUserPayload({ user_id: '   ' })).toBeNull();
  });

  it('normalizes an email signup payload', () => {
    expect(parseNewAuthUserPayload(EMAIL_PAYLOAD)).toEqual({
      userId: 'user-123',
      email: 'new-user@example.com',
      phone: null,
      provider: 'email',
      providers: ['email'],
      createdAt: '2026-12-29T10:00:00Z',
      emailConfirmedAt: null,
    });
  });

  it('falls back to provider "unknown" and derives providers from provider', () => {
    const parsed = parseNewAuthUserPayload({ user_id: 'u-2' });

    expect(parsed).toMatchObject({ provider: 'unknown', providers: [] });
  });
});

describe('formatNewUserAlertEmail', () => {
  it('includes the email, provider and user id, escaping HTML', () => {
    const email = formatNewUserAlertEmail({
      userId: 'user-123',
      email: 'a<b>@example.com',
      phone: null,
      provider: 'google',
      providers: ['google'],
      createdAt: '2026-12-29T10:00:00Z',
      emailConfirmedAt: null,
    });

    expect(email.subject).toContain('google');
    expect(email.subject).toContain('a<b>@example.com');
    expect(email.html).toContain('a&lt;b&gt;@example.com');
    expect(email.html).toContain('google');
    expect(email.html).toContain('user-123');
  });
});

describe('POST /api/security/new-user', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.withScope.mockImplementation((callback: (s: typeof scope) => void) => callback(scope));
    (env as { cronSecret: string }).cronSecret = 'test-cron-secret';
  });

  afterEach(() => {
    (env as { cronSecret: string }).cronSecret = 'test-cron-secret';
  });

  it('401 when the Authorization header is missing', async () => {
    const res = await POST(alertRequest(EMAIL_PAYLOAD));

    expect(res.status).toBe(401);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('401 when the bearer token is wrong', async () => {
    const res = await POST(alertRequest(EMAIL_PAYLOAD, { bearer: 'wrong-secret' }));

    expect(res.status).toBe(401);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('401 fail-closed when CRON_SECRET is not configured', async () => {
    (env as { cronSecret: string }).cronSecret = '';
    const res = await POST(alertRequest(EMAIL_PAYLOAD, { bearer: '' }));

    expect(res.status).toBe(401);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('400 when the body is not valid JSON', async () => {
    const request = new Request('http://localhost/api/security/new-user', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-cron-secret' },
      body: 'not-json',
    });

    const res = await POST(request);

    expect(res.status).toBe(400);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('400 when user_id is missing', async () => {
    const res = await POST(
      alertRequest({ email: 'x@example.com' }, { bearer: 'test-cron-secret' }),
    );

    expect(res.status).toBe(400);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it('200 and sends the operator email for an email signup (provider included)', async () => {
    const res = await POST(alertRequest(EMAIL_PAYLOAD, { bearer: 'test-cron-secret' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true });
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
    const sent = mocks.sendEmail.mock.calls[0][0] as { to: string; subject: string; html: string };
    expect(sent.to).toBe('operator@example.com');
    expect(sent.subject).toContain('new-user@example.com');
    expect(sent.subject).toContain('email');
    expect(sent.html).toContain('new-user@example.com');
    expect(sent.html).toContain('email');
    expect(sent.html).toContain('user-123');
  });

  it('200 and includes the provider for a Google signup', async () => {
    const res = await POST(
      alertRequest(
        {
          ...EMAIL_PAYLOAD,
          user_id: 'user-google',
          email: 'g@example.com',
          provider: 'google',
          providers: ['google'],
        },
        { bearer: 'test-cron-secret' },
      ),
    );

    expect(res.status).toBe(200);
    const sent = mocks.sendEmail.mock.calls[0][0] as { subject: string; html: string };
    expect(sent.subject).toContain('google');
    expect(sent.html).toContain('google');
  });

  it('200 even when Sentry throws — the email still goes out', async () => {
    mocks.withScope.mockImplementation(() => {
      throw new Error('sentry down');
    });

    const res = await POST(alertRequest(EMAIL_PAYLOAD, { bearer: 'test-cron-secret' }));

    expect(res.status).toBe(200);
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
    expect(mocks.error).toHaveBeenCalled();
  });
});

describe('sendNewUserSignupAlert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.withScope.mockImplementation((callback: (s: typeof scope) => void) => callback(scope));
  });

  it('logs, captures a Sentry message without the email, and sends the Resend email', async () => {
    const user = {
      userId: 'user-123',
      email: 'new-user@example.com',
      phone: null,
      provider: 'email',
      providers: ['email'],
      createdAt: '2026-12-29T10:00:00Z',
      emailConfirmedAt: null,
    };

    await sendNewUserSignupAlert(user);

    expect(mocks.warn).toHaveBeenCalledWith(
      'security.new_auth_user',
      expect.objectContaining({ userId: 'user-123', provider: 'email' }),
    );
    expect(mocks.captureMessage).toHaveBeenCalledWith('New auth user signup');
    const sentryExtras = [
      ...scope.setExtra.mock.calls.map((call) => call[0]),
      ...scope.setTag.mock.calls.map((call) => call[0]),
    ];
    expect(sentryExtras).not.toContain('email');
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'operator@example.com',
        html: expect.stringContaining('new-user@example.com'),
      }),
    );
  });
});
