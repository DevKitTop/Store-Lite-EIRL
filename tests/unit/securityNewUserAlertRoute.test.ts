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

const BASE = {
  user_id: 'user-123',
  email: 'new-user@example.com',
  phone: null,
  provider: 'email',
  providers: ['email'],
  created_at: '2026-12-29T10:00:00+00:00',
  email_confirmed_at: null,
};

function req(body: string, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/security/new-user', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
  });
}

describe('VERIFIER route auth matrix', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.withScope.mockImplementation((cb: (s: typeof scope) => void) => cb(scope));
    (env as { cronSecret: string }).cronSecret = 'test-cron-secret';
  });
  afterEach(() => {
    (env as { cronSecret: string }).cronSecret = 'test-cron-secret';
  });

  const rejected: [string, Record<string, string>][] = [
    ['no header', {}],
    ['empty bearer', { Authorization: 'Bearer' }],
    ['bearer plus space only', { Authorization: 'Bearer ' }],
    ['bearer plus tab only', { Authorization: 'Bearer \t ' }],
    ['basic scheme', { Authorization: 'Basic dGVzdC1jcm9uLXNlY3JldA==' }],
    ['prefix of secret', { Authorization: 'Bearer test-cron-secre' }],
    ['secret with suffix', { Authorization: 'Bearer test-cron-secretX' }],
    ['secret plus extra token', { Authorization: 'Bearer test-cron-secret extra' }],
    ['unprefixed secret', { Authorization: 'test-cron-secret' }],
    ['empty value', { Authorization: '' }],
  ];
  it.each(rejected)('401 for %s', async (_name, headers) => {
    const res = await POST(req(JSON.stringify(BASE), headers));
    expect(res.status).toBe(401);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    expect(mocks.captureMessage).not.toHaveBeenCalled();
  });

  const accepted: [string, Record<string, string>][] = [
    ['exact Bearer', { Authorization: 'Bearer test-cron-secret' }],
    ['lowercase scheme', { Authorization: 'bearer test-cron-secret' }],
    ['multiple spaces', { Authorization: 'Bearer    test-cron-secret' }],
    ['trailing space', { Authorization: 'Bearer test-cron-secret ' }],
    ['leading space', { Authorization: '  Bearer test-cron-secret' }],
  ];
  it.each(accepted)('200 for %s', async (_name, headers) => {
    const res = await POST(req(JSON.stringify(BASE), headers));
    expect(res.status).toBe(200);
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('fails closed when cronSecret empty for any bearer', async () => {
    (env as { cronSecret: string }).cronSecret = '';
    for (const header of ['Bearer test-cron-secret', 'Bearer ', 'Bearer x']) {
      const res = await POST(req(JSON.stringify(BASE), { Authorization: header }));
      expect(res.status).toBe(401);
    }
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  const badBodies: [string, string][] = [
    ['empty body', ''],
    ['malformed json', '{'],
    ['json array', '[]'],
    ['json null', 'null'],
    ['json string', '"hello"'],
    ['json number', '42'],
    ['numeric user_id', '{"user_id":123}'],
    ['blank user_id', '{"user_id":"   "}'],
    ['null user_id', '{"user_id":null}'],
    ['array user_id', '{"user_id":["u"]}'],
  ];
  it.each(badBodies)('400 for %s', async (_name, body) => {
    const res = await POST(req(body, { Authorization: 'Bearer test-cron-secret' }));
    expect(res.status).toBe(400);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});

describe('VERIFIER payload + rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendEmail.mockResolvedValue(undefined);
    mocks.withScope.mockImplementation((cb: (s: typeof scope) => void) => cb(scope));
    (env as { cronSecret: string }).cronSecret = 'test-cron-secret';
  });

  it('renders provider for email, google, facebook and phone signups', async () => {
    for (const row of [
      { ...BASE, provider: 'email', providers: ['email'] },
      { ...BASE, provider: 'google', providers: ['google', 'email'] },
      { ...BASE, provider: 'facebook', providers: ['facebook'] },
      { ...BASE, provider: 'phone', providers: ['phone'], email: null, phone: '+51958119418' },
    ]) {
      vi.clearAllMocks();
      mocks.sendEmail.mockResolvedValue(undefined);
      const res = await POST(
        req(JSON.stringify(row), { Authorization: 'Bearer test-cron-secret' }),
      );
      expect(res.status).toBe(200);
      const sent = mocks.sendEmail.mock.calls[0][0] as { subject: string; html: string };
      expect(sent.subject).toContain(row.provider);
      expect(sent.html).toContain(row.provider);
    }
  });

  it('escapes html in email/phone/provider/user id fields', async () => {
    const row = {
      ...BASE,
      user_id: 'u<1>',
      email: '<img src=x onerror=alert(1)>@e.com',
      phone: '<b>1</b>',
      provider: 'x<script>',
      providers: ['x<script>'],
    };
    const res = await POST(req(JSON.stringify(row), { Authorization: 'Bearer test-cron-secret' }));
    expect(res.status).toBe(200);
    const sent = mocks.sendEmail.mock.calls[0][0] as { html: string };
    expect(sent.html).not.toContain('<script>');
    expect(sent.html).not.toContain('<img');
    expect(sent.html).not.toContain('<b>');
    expect(sent.html).toContain('&lt;script&gt;');
  });

  it('Sentry extras contain no email or phone values', async () => {
    await sendNewUserSignupAlert({
      userId: 'user-123',
      email: 'secret-address@example.com',
      phone: '+51958119418',
      provider: 'google',
      providers: ['google'],
      createdAt: '2026-12-29T10:00:00+00:00',
      emailConfirmedAt: null,
    });
    const values = [
      ...scope.setExtra.mock.calls.map((c) => c[1]),
      ...scope.setTag.mock.calls.map((c) => c[1]),
    ].map((v) => JSON.stringify(v));
    for (const v of values) {
      expect(v).not.toContain('secret-address@example.com');
      expect(v).not.toContain('+51958119418');
      expect(v).not.toContain('51958119418');
    }
    const names = [
      ...scope.setExtra.mock.calls.map((c) => c[0]),
      ...scope.setTag.mock.calls.map((c) => c[0]),
    ];
    expect(names).not.toContain('email');
    expect(names).not.toContain('phone');
    const warnPayload = JSON.stringify(mocks.warn.mock.calls);
    expect(warnPayload).not.toContain('secret-address@example.com');
    expect(warnPayload).not.toContain('51958119418');
  });

  it('Resend email carries full details for operator', async () => {
    const parsed = parseNewAuthUserPayload({
      user_id: 'user-999',
      email: 'full@example.com',
      phone: '+51911112222',
      provider: 'google',
      providers: ['google', 'email'],
      created_at: '2026-12-29T10:00:00+00:00',
      email_confirmed_at: '2026-12-29T10:01:00+00:00',
    });
    expect(parsed).not.toBeNull();
    const { subject, html } = formatNewUserAlertEmail(parsed!);
    for (const needle of [
      'full@example.com',
      '+51911112222',
      'google',
      'email',
      'user-999',
      '2026-12-29T10:00:00+00:00',
      '2026-12-29T10:01:00+00:00',
    ]) {
      expect(subject + html).toContain(needle);
    }
    await sendNewUserSignupAlert(parsed!);
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'operator@example.com' }),
    );
  });

  it('parse filters non-string providers entries and tolerates missing optional fields', () => {
    const parsed = parseNewAuthUserPayload({
      user_id: 'u-1',
      provider: 'email',
      providers: ['email', 7, null, '', 'google'],
    });
    expect(parsed).toMatchObject({
      userId: 'u-1',
      email: null,
      phone: null,
      provider: 'email',
      providers: ['email', 'google'],
      createdAt: null,
      emailConfirmedAt: null,
    });
  });
});
