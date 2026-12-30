import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Structural test for migration 0064 — auth signup alert.
 *
 * The migration is applied by an operator (not executed by CI against a live
 * DB), so we assert its shape instead of running it: trigger on auth.users
 * AFTER INSERT, pg_net POST to the app endpoint, URL + secret read from
 * Supabase Vault (never hardcoded), and an exception guard so a failing alert
 * can never block user creation.
 */
const migrationPath = join(process.cwd(), 'migrations', '0064_auth_signup_alert.sql');

function readMigration(): string {
  return readFileSync(migrationPath, 'utf8');
}

describe('migration 0064 — auth signup alert', () => {
  it('is registered in the migrations ledger', () => {
    const ledger = JSON.parse(
      readFileSync(join(process.cwd(), 'migrations', 'ledger.json'), 'utf8'),
    ) as { files: { file: string }[] };

    expect(ledger.files.map((entry) => entry.file)).toContain('0064_auth_signup_alert.sql');
  });

  it('enables pg_net + vault and creates an AFTER INSERT trigger on auth.users', () => {
    const sql = readMigration();

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS pg_net');
    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS supabase_vault');
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.notify_new_auth_user\(\)/);
    expect(sql).toMatch(/DROP TRIGGER IF EXISTS on_auth_user_created_signup_alert ON auth\.users/);
    expect(sql).toMatch(/AFTER INSERT ON auth\.users/);
    expect(sql).toMatch(/EXECUTE FUNCTION public\.notify_new_auth_user\(\)/);
  });

  it('reads the endpoint url and secret from Supabase Vault instead of hardcoding them', () => {
    const sql = readMigration();

    expect(sql).toContain('vault.decrypted_secrets');
    expect(sql).toContain("'signup_alert_url'");
    expect(sql).toContain("'signup_alert_secret'");
    expect(sql).toContain('net.http_post');
    expect(sql).toContain('Authorization');
    // No literal bearer token committed in the SQL.
    expect(sql).not.toMatch(/Bearer [A-Za-z0-9]/);
  });

  it('includes the provider in the alert payload', () => {
    const sql = readMigration();

    expect(sql).toContain("->> 'provider'");
    expect(sql).toContain("'provider'");
    expect(sql).toContain("'user_id'");
    expect(sql).toContain("'email'");
  });

  it('never blocks signup: SECURITY DEFINER plus an exception guard that returns NEW', () => {
    const sql = readMigration();

    expect(sql).toContain('SECURITY DEFINER');
    expect(sql).toMatch(/EXCEPTION WHEN OTHERS THEN/);
    expect(sql).toMatch(/RAISE WARNING/);
    expect(sql).toMatch(/RETURN NEW;/);
  });
});
