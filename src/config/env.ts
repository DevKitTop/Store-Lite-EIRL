import { publicEnv } from '@/config/env.public';

/**
 * SERVER-ONLY configuration.
 *
 * Consumed by server components, route handlers, server actions and the proxy.
 * It reads server secrets and fails fast when a production secret is missing.
 *
 * DO NOT import this module from a `'use client'` module, or from any module
 * reachable by one: Next.js only inlines `NEXT_PUBLIC_*` variables into the
 * browser bundle, so every other variable is `undefined` there and the
 * production checks below would throw on every page — which is exactly the
 * "SUPABASE_SERVICE_ROLE_KEY is required in production" crash this file's
 * client-safe sibling exists to prevent. Client-reachable code imports
 * `@/config/env.public`; `tests/unit/envClientBoundary.test.ts` enforces the
 * boundary.
 */
export const env = {
  // Public values, shared with client-reachable code via @/config/env.public
  ...publicEnv,
  // Only available server-side — never expose to the client
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
  // Feature flags
  // Order Flow V2 — nuevo ciclo de vida de 12 estados con state machine, timeline, attachments
  orderFlowV2: process.env.ORDER_FLOW_V2 === 'true',
  // Dominio compartido para cookies cross-subdominio (Fase 4).
  //   Producción: `.store-lite.com`
  //   Desarrollo: `.localhost`
  //   null/empty → cookies host-only (comportamiento default, no cross-subdominio)
  sharedCookieDomain: process.env.SHARED_COOKIE_DOMAIN || null,
  // JSON.pe API Configuration (Server-side only) — consulta RUC, DNI, representantes
  jsonToken: process.env.JSON_TOKEN!,
  jsonpeApiBaseUrl: process.env.JSONPE_API_BASE_URL || 'https://api.json.pe/api',
  jsonWspInstance: process.env.JSON_WSP_INSTANCE!,
  // Twilio WhatsApp OTP Configuration (Server-side only)
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID!,
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN!,
  twilioWhatsAppNumber: process.env.TWILIO_WHATSAPP_NUMBER!,
  // Twilio Verify Service SID for OTP verification (WhatsApp)
  twilioServiceSid: process.env.TWILIO_SERVICE_SID!,
  // JSON.pe SMS — order notifications to customers
  jsonpeSmsToken: process.env.JSONPE_SMS_TOKEN!,
  // Culqi — al activar esta flag, solo se aceptan llaves _live (producción).
  //   false/omit → acepta cualquier key pk_/sk_ (desarrollo).
  //   true       → fuerza pk_live_ / sk_live_ al guardar credenciales.
  enforceLiveCulqiKeys: process.env.CULQI_ENFORCE_LIVE_KEYS === 'true',
  // Culqi webhook authentication (CulqiPanel uses basic auth)
  culqiWebhookUser: process.env.CULQI_WEBHOOK_USER || '',
  culqiWebhookPass: process.env.CULQI_WEBHOOK_PASS || '',
  // Resend — transactional emails (Server-side only)
  resendApiKey: process.env.RESEND_API_KEY!,
  resendFromEmail: process.env.RESEND_FROM_EMAIL!,
  // SECURITY_ALERT_EMAIL — recipient for security alerts (new auth user
  //   signups). Falls back to the operator address used by feedback emails.
  securityAlertEmail: process.env.SECURITY_ALERT_EMAIL || 'devkittopsac@gmail.com',
  // OTP Hashing (Server-side only)
  // Usado como HMAC secret para hashear OTPs antes de almacenarlos en DB.
  // En producción, debe ser un string aleatorio fuerte. Si no se configura,
  // se usa un fallback para dev — pero OJO, no es seguro para producción.
  otpHashSecret: process.env.OTP_HASH_SECRET || 'dev-fallback-otp-secret-not-for-production',
  // ORDER_ACCESS_COOKIE_SECRET — HMAC secret for the signed `order_access_{token}`
  //   cookie that upgrades an order page from its PII-free projection to the full
  //   row (server-side only).
  //   DELIBERATELY INVERTED from `otpHashSecret` above, which falls back to a
  //   known dev string. An OTP hash is integrity-only, so a guessable fallback is
  //   merely embarrassing; this secret gates an ACCESS DECISION, so a known
  //   fallback would mean an unset PRODUCTION secret still verifies cookies —
  //   i.e. it would silently AUTHORIZE instead of denying. Hence `''`, and
  //   `verifyOrderAccessCookie` treats `''` as "nothing verifies".
  orderAccessCookieSecret: process.env.ORDER_ACCESS_COOKIE_SECRET || '',
  // CRON_SECRET / cron_secret — protege los endpoints cron contra acceso público.
  //   Las llamadas desde Supabase pg_cron deben incluir este token.
  cronSecret: process.env.CRON_SECRET || process.env.cron_secret || '',
  // Web Push / VAPID (server-side only). The public key is delivered to the
  // browser by /api/push/config; the private key and subject must never leave
  // the server. Missing values disable push delivery without crashing the app.
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || '',
  // PLATFORM_ADMIN_IDS — allowlist of Supabase auth user ids allowed to run
  //   operator-only cross-tenant reports (server-side only). Comma-separated;
  //   blanks are dropped. Unset → [] (fail-closed, never a wildcard).
  platformAdminIds: (process.env.PLATFORM_ADMIN_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // SASS_API_KEY — shared secret for the `x-sass-key` header on service
  //   endpoints (server-side only). Unset → '' so an empty header can never match.
  sassApiKey: process.env.SASS_API_KEY || '',
  // Meta Pixel + Conversions API (CAPI) — tracking consent-gated (ver sl_consent_status).
  //   NEXT_PUBLIC_META_PIXEL_ID: público, usado por el pixel en el navegador.
  //   META_CAPI_ACCESS_TOKEN: solo server-side, NUNCA exponer al cliente.
  //   META_TEST_EVENT_CODE: opcional, para validar eventos en Meta Events Manager.
  //   Todos con fallback vacío: sin config, warnings y no-op (el app nunca crashea).
  metaCapiAccessToken: process.env.META_CAPI_ACCESS_TOKEN || '',
  metaTestEventCode: process.env.META_TEST_EVENT_CODE || '',

  // YCloud WhatsApp Embedded Signup (Server-side only)
  //   YCLOUD_API_KEY: Tech Partner API key
  //   YCLOUD_WABA_ID: Store Lite's WABA ID in YCloud
  //   YCLOUD_WEBHOOK_SECRET: Webhook signature verification secret
  ycloudApiKey: process.env.YCLOUD_API_KEY || '',
  ycloudWabaId: process.env.YCLOUD_WABA_ID || '',
  ycloudWebhookSecret: process.env.YCLOUD_WEBHOOK_SECRET || '',
  // YCloud Meta Embedded Signup (FB SDK) — coexistence popup
  // WhatsApp anti-spam rate limiting (per channel/seller) — protects the Meta
  // quality rating. Kept as STRINGS on purpose; parsing lives in the send
  // guards (src/core/whatsapp/guards/whatsappSendGuards.ts). Defaults are safe.
  whatsappRateLimitPerWindow: process.env.WHATSAPP_RATE_LIMIT_PER_WINDOW || '100',
  whatsappRateLimitWindowMinutes: process.env.WHATSAPP_RATE_LIMIT_WINDOW_MINUTES || '5',
} as const;

const isProd = process.env.NODE_ENV === 'production';
const isCi = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';

// Optional: Add validation here to throw early if vars are missing
if (!env.supabaseUrl || !env.supabaseAnonKey) {
  console.warn('Supabase environment variables are missing. Some features may not work.');
}
if (isProd && !isCi && !env.supabaseServiceRoleKey) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in production');
}

// Twilio validation
if (!env.twilioAccountSid || !env.twilioAuthToken || !env.twilioWhatsAppNumber) {
  console.warn('Twilio environment variables are missing. WhatsApp OTP will not work.');
}
if (!env.twilioServiceSid) {
  console.warn('TWILIO_SERVICE_SID is missing. OTP verification via Twilio Verify will not work.');
}

// Resend validation
if (!env.resendApiKey || !env.resendFromEmail) {
  console.warn('Resend environment variables are missing. Email notifications will not work.');
}

// OTP hash secret: warn if using dev fallback
if (!process.env.OTP_HASH_SECRET) {
  if (isProd && !isCi) {
    throw new Error('OTP_HASH_SECRET is required in production');
  }
  console.warn(
    '[OTP] OTP_HASH_SECRET not set. Using DEV FALLBACK — DO NOT USE IN PRODUCTION. ' +
      'Set a strong random string in production.',
  );
}

// Order access cookie secret: warn-if-missing beside the OTP precedent. Note the
// asymmetry with the message above — here the unset state denies everything, it
// does not fall back.
if (!process.env.ORDER_ACCESS_COOKIE_SECRET) {
  if (isProd && !isCi) {
    throw new Error('ORDER_ACCESS_COOKIE_SECRET is required in production');
  }
  console.warn(
    '[Orders] ORDER_ACCESS_COOKIE_SECRET not set. Order pages will serve the PII-free ' +
      'projection and never grant full access. Set a strong random string in production.',
  );
}

// Meta Pixel / CAPI validation — warn-if-missing, never crash.
// El pixel funciona sin token CAPI; CAPI no envía nada sin token.
if (!env.metaPixelId) {
  console.warn('NEXT_PUBLIC_META_PIXEL_ID is missing. Meta Pixel tracking will not load.');
}
if (!env.metaCapiAccessToken) {
  console.warn('META_CAPI_ACCESS_TOKEN is missing. Meta CAPI events will not sent.');
}

// YCloud WhatsApp validation
if (!env.ycloudApiKey || !env.ycloudWabaId) {
  console.warn(
    'YCloud environment variables (YCLOUD_API_KEY, YCLOUD_WABA_ID) are missing. WhatsApp Embedded Signup will not work.',
  );
}
if (!env.ycloudWebhookSecret) {
  // YCloud Meta Embedded Signup (FB SDK) - coexistence popup
  console.warn(
    'YCLOUD_WEBHOOK_SECRET is missing. Webhook signature verification will be skipped in development.',
  );
}

// Critical secrets for payments/webhooks
if (isProd && !isCi) {
  if (!env.cronSecret) {
    throw new Error('CRON_SECRET is required in production');
  }
  if (!env.culqiWebhookUser || !env.culqiWebhookPass) {
    throw new Error('CULQI_WEBHOOK_USER and CULQI_WEBHOOK_PASS are required in production');
  }
  if (!env.sassApiKey) {
    throw new Error('SASS_API_KEY is required in production');
  }
} else {
  if (!env.cronSecret)
    console.warn('[cron] CRON_SECRET not set. Cron endpoints may be unprotected.');
  if (!env.vapidPublicKey || !env.vapidPrivateKey || !env.vapidSubject)
    console.warn('[push] VAPID variables are missing. Web Push delivery is disabled.');
  if (!env.culqiWebhookUser || !env.culqiWebhookPass)
    console.warn(
      '[culqi-webhook] CULQI_WEBHOOK_USER/PASS not set. Basic auth may be disabled in dev.',
    );
}
