// =====================================================
// SECURITY ALERT - new auth user endpoint
// =====================================================
// Receives the POST fired by the Supabase trigger
// public.notify_new_auth_user() (migration 0064) through pg_net, and alerts
// the operator via Resend + Sentry.
//
// Auth: Authorization: Bearer <CRON_SECRET>, compared in constant time. Fails
// closed when CRON_SECRET is empty.
// =====================================================

import { env } from '@/config/env';
import { logger, toErrorDetail } from '@/lib/logger';
import { parseNewAuthUserPayload, sendNewUserSignupAlert } from '@/lib/security/newUserSignupAlert';
import { safeTokenEqual } from '@/lib/tokenCompare';
import { NextResponse } from 'next/server';

function extractBearerToken(header: string | null): string {
  if (!header) return '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

export async function POST(request: Request) {
  const token = extractBearerToken(request.headers.get('authorization'));
  if (!token || !env.cronSecret || !safeTokenEqual(token, env.cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const user = parseNewAuthUserPayload(body);
  if (!user) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  try {
    await sendNewUserSignupAlert(user);
  } catch (error) {
    logger.error('security.new_auth_user: alert failed', { error: toErrorDetail(error) });
    return NextResponse.json({ success: false }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
