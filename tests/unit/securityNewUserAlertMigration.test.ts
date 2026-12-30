import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { parseNewAuthUserPayload } from '@/lib/security/newUserSignupAlert';

const sql = readFileSync(join(process.cwd(), 'migrations', '0064_auth_signup_alert.sql'), 'utf8');
const fnStart = sql.indexOf('CREATE OR REPLACE FUNCTION public.notify_new_auth_user()');
const fnBody = sql.slice(fnStart, sql.indexOf('$$;', fnStart) + 3);
const docs = readFileSync(join(process.cwd(), 'docs', 'security-new-user-alert.md'), 'utf8');
const envExample = readFileSync(join(process.cwd(), '.env.example'), 'utf8');

describe('VERIFIER migration 0064 semantics', () => {
  it('function is SECURITY DEFINER with empty search_path and qualified references', () => {
    expect(fnBody).toMatch(/SECURITY DEFINER/);
    expect(fnBody).toMatch(/SET search_path = ''/);
    expect(fnBody).toMatch(/FROM vault\.decrypted_secrets/);
    expect(fnBody).toMatch(/PERFORM net\.http_post\(/);
    // no unqualified http_post call
    expect(fnBody).not.toMatch(/(?<!net\.)http_post\(/);
  });

  it('every failure path returns NEW, warns only, and never raises an exception', () => {
    expect(fnBody).not.toMatch(/RAISE\s+EXCEPTION/i);
    expect(fnBody).toMatch(/RAISE\s+WARNING/);
    const returns = fnBody.match(/RETURN\s+[^;]+;/g) ?? [];
    expect(returns.length).toBeGreaterThanOrEqual(3);
    for (const r of returns) expect(r.trim()).toBe('RETURN NEW;');
  });

  it('exception handler encloses the Vault lookups and the HTTP call', () => {
    const begin = fnBody.indexOf('BEGIN');
    const exception = fnBody.indexOf('EXCEPTION WHEN OTHERS THEN');
    const http = fnBody.indexOf('net.http_post(');
    const vault = fnBody.indexOf('vault.decrypted_secrets');
    const end = fnBody.lastIndexOf('END;');
    expect(begin).toBeGreaterThan(-1);
    expect(vault).toBeGreaterThan(begin);
    expect(http).toBeGreaterThan(begin);
    expect(exception).toBeGreaterThan(http);
    expect(end).toBeGreaterThan(exception);
    expect(fnBody.slice(exception, end)).toMatch(/RAISE\s+WARNING[\s\S]*RETURN NEW;/);
  });

  it('missing Vault secrets skip the HTTP call and return NEW', () => {
    const guard = fnBody.indexOf('IF alert_url IS NULL');
    const http = fnBody.indexOf('net.http_post(');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(http);
    const guardBlock = fnBody.slice(guard, fnBody.indexOf('END IF;'));
    expect(guardBlock).toMatch(/alert_secret IS NULL/);
    expect(guardBlock).toMatch(/RAISE\s+WARNING/);
    expect(guardBlock).toMatch(/RETURN NEW;/);
    expect(guardBlock).not.toMatch(/http_post/);
  });

  it('attaches an AFTER INSERT trigger to auth.users for every row', () => {
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS pg_net/);
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS supabase_vault/);
    expect(sql).toMatch(
      /CREATE TRIGGER on_auth_user_created_signup_alert\s+AFTER INSERT ON auth\.users\s+FOR EACH ROW\s+EXECUTE FUNCTION public\.notify_new_auth_user\(\);/,
    );
  });

  it('payload keys line up 1:1 with parseNewAuthUserPayload fields', () => {
    const keys = [
      'user_id',
      'email',
      'phone',
      'provider',
      'providers',
      'created_at',
      'email_confirmed_at',
    ];
    for (const key of keys) expect(fnBody).toContain(`'${key}'`);

    // Simulate the JSON that jsonb_build_object produces for a google signup.
    const simulated = {
      user_id: 'user-123',
      email: 'g@example.com',
      phone: null,
      provider: 'google',
      providers: ['google', 'email'],
      created_at: '2026-12-29T10:00:00+00:00',
      email_confirmed_at: null,
    };
    expect(parseNewAuthUserPayload(simulated)).toEqual({
      userId: 'user-123',
      email: 'g@example.com',
      phone: null,
      provider: 'google',
      providers: ['google', 'email'],
      createdAt: '2026-12-29T10:00:00+00:00',
      emailConfirmedAt: null,
    });
  });

  it('contains no committed secrets or literal bearer tokens', () => {
    expect(sql).not.toMatch(/Bearer\s+[A-Za-z0-9._-]{4,}/);
    expect(sql).not.toMatch(/signup_alert_secret'\s*,\s*'[^']+'/);
    expect(docs).not.toMatch(/Bearer\s+[A-Za-z0-9._-]{8,}(?!<)/);
    expect(envExample).toContain('SECURITY_ALERT_EMAIL=alerts@yourdomain.com');
  });
});

describe('VERIFIER env + docs (S4, S5)', () => {
  it('SECURITY_ALERT_EMAIL falls back to the existing operator address', async () => {
    vi.resetModules();
    vi.stubEnv('SECURITY_ALERT_EMAIL', '');
    const { env: fallback } = await import('@/config/env');
    expect(fallback.securityAlertEmail).toBe('devkittopsac@gmail.com');

    vi.resetModules();
    vi.stubEnv('SECURITY_ALERT_EMAIL', 'alerts@example.org');
    const { env: configured } = await import('@/config/env');
    expect(configured.securityAlertEmail).toBe('alerts@example.org');
    vi.unstubAllEnvs();
  });

  it('runbook documents Vault setup, SECURITY_ALERT_EMAIL and applying 0064', () => {
    for (const needle of [
      '0064_auth_signup_alert.sql',
      'vault.create_secret',
      'signup_alert_url',
      'signup_alert_secret',
      'SECURITY_ALERT_EMAIL',
      'CRON_SECRET',
      '/api/security/new-user',
    ]) {
      expect(docs).toContain(needle);
    }
  });
});
