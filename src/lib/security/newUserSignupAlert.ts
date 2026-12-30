// =====================================================
// SECURITY ALERT - new auth user signup
// =====================================================
// Called by POST /api/security/new-user when the Supabase trigger
// public.notify_new_auth_user() (migration 0064) reports a new row in
// auth.users.
//
// Two channels:
//   * Resend email to the operator (full details, including the email)
//   * Sentry message (provider + user id only; no email/PII)
//
// The Sentry message is captured through a scoped call so the operator can
// attach an alert rule to the `security.new_auth_user` tag without touching
// the email channel.
// =====================================================

import { env } from '@/config/env';
import { sendEmail } from '@/lib/email/resend';
import { logger, toErrorDetail } from '@/lib/logger';
import * as Sentry from '@sentry/nextjs';

export interface NewAuthUser {
  userId: string;
  email: string | null;
  phone: string | null;
  provider: string;
  providers: string[];
  createdAt: string | null;
  emailConfirmedAt: string | null;
}

function readOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Validates and normalizes the JSON body posted by the auth.users trigger.
 * Returns null when the payload cannot be trusted (not an object, no user_id).
 */
export function parseNewAuthUserPayload(raw: unknown): NewAuthUser | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;

  const record = raw as Record<string, unknown>;
  const userId = readOptionalString(record.user_id);
  if (!userId) return null;

  const provider = readOptionalString(record.provider) ?? 'unknown';
  let providers: string[] = [];
  if (Array.isArray(record.providers)) {
    providers = record.providers.filter(
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
    );
  }
  if (providers.length === 0 && provider !== 'unknown') {
    providers = [provider];
  }

  return {
    userId,
    email: readOptionalString(record.email),
    phone: readOptionalString(record.phone),
    provider,
    providers,
    createdAt: readOptionalString(record.created_at),
    emailConfirmedAt: readOptionalString(record.email_confirmed_at),
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function row(label: string, value: string | null): string {
  const display = value && value.length > 0 ? escapeHtml(value) : 'n/a';
  return (
    `<tr>` +
    `<td style="padding: 8px 12px; color: #6c757d; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; vertical-align: top;">${escapeHtml(label)}</td>` +
    `<td style="padding: 8px 12px; color: #212529; font-size: 14px; word-break: break-word;">${display}</td>` +
    `</tr>`
  );
}

export function formatNewUserAlertEmail(user: NewAuthUser): { subject: string; html: string } {
  const identifier = user.email ?? user.phone ?? user.userId;
  const subject = `[Store Lite] New auth user: ${identifier} (${user.provider})`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #1f2937; border-radius: 12px 12px 0 0; padding: 20px 24px;">
        <h1 style="color: #ffffff; margin: 0; font-size: 18px;">New auth user signup</h1>
        <p style="color: rgba(255,255,255,0.75); margin: 6px 0 0; font-size: 13px;">Provider: ${escapeHtml(user.provider)}</p>
      </div>
      <div style="background: #ffffff; border: 1px solid #e9ecef; border-top: none; border-radius: 0 0 12px 12px; padding: 20px 24px;">
        <table style="width: 100%; border-collapse: collapse;">
          ${row('Email', user.email)}
          ${row('Provider', user.provider)}
          ${row('Providers', user.providers.length > 0 ? user.providers.join(', ') : 'unknown')}
          ${row('Phone', user.phone)}
          ${row('User ID', user.userId)}
          ${row('Created at', user.createdAt)}
          ${row('Email confirmed at', user.emailConfirmedAt)}
        </table>
        <p style="margin: 16px 0 0; color: #6c757d; font-size: 12px;">
          Every new auth.users row triggers this alert (all providers). Review the Supabase Authentication users list if you do not recognize this signup.
        </p>
      </div>
    </div>
  `;

  return { subject, html };
}

/**
 * Sends the alert through both channels. The Sentry event never carries the
 * email or phone; the Resend email is the operator-facing detail.
 */
export async function sendNewUserSignupAlert(user: NewAuthUser): Promise<void> {
  logger.warn('security.new_auth_user', {
    userId: user.userId,
    provider: user.provider,
    providers: user.providers,
    createdAt: user.createdAt,
  });

  try {
    Sentry.withScope((scope) => {
      scope.setLevel('warning');
      scope.setTag('event', 'auth.new_user');
      scope.setTag('auth.provider', user.provider);
      scope.setExtra('user_id', user.userId);
      scope.setExtra('providers', user.providers);
      scope.setExtra('created_at', user.createdAt);
      Sentry.captureMessage('New auth user signup');
    });
  } catch (error) {
    logger.error('security.new_auth_user: sentry capture failed', {
      error: toErrorDetail(error),
    });
  }

  const { subject, html } = formatNewUserAlertEmail(user);
  await sendEmail({
    to: env.securityAlertEmail,
    subject,
    html,
  });
}
