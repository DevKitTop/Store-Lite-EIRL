-- =====================================================
-- 0064 - Auth signup alert (new auth.users trigger)
-- =====================================================
-- Alerts the operator on ANY new auth user, every provider:
--   auth.users AFTER INSERT
--     -> public.notify_new_auth_user() (SECURITY DEFINER)
--     -> pg_net net.http_post
--     -> POST <signup_alert_url> with CRON_SECRET bearer
--     -> app route /api/security/new-user -> Resend email + Sentry event
--
-- CONFIGURATION (values stay OUT of git; run in the SQL editor before relying
-- on the alert):
--   select vault.create_secret(
--     'https://storelite.app/api/security/new-user', 'signup_alert_url');
--   select vault.create_secret(
--     '<same value as CRON_SECRET>', 'signup_alert_secret');
--
-- Safety: the trigger never blocks signup. Every failure (missing extensions,
-- missing Vault secrets, pg_net errors) is caught and only raises a WARNING;
-- NEW is always returned. Missing secrets skip the HTTP call.
--
-- ADDITIVE and IDEMPOTENT.
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
--> statement-breakpoint

CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.notify_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  alert_url text;
  alert_secret text;
BEGIN
  SELECT decrypted_secret INTO alert_url
  FROM vault.decrypted_secrets
  WHERE name = 'signup_alert_url'
  LIMIT 1;

  SELECT decrypted_secret INTO alert_secret
  FROM vault.decrypted_secrets
  WHERE name = 'signup_alert_secret'
  LIMIT 1;

  IF alert_url IS NULL OR alert_url = '' OR alert_secret IS NULL OR alert_secret = '' THEN
    RAISE WARNING 'signup alert: vault secrets signup_alert_url/signup_alert_secret are not configured; skipping alert';
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := alert_url,
    body := jsonb_build_object(
      'user_id', NEW.id,
      'email', NEW.email,
      'phone', NEW.phone,
      'provider', COALESCE(NEW.raw_app_meta_data ->> 'provider', 'unknown'),
      'providers', COALESCE(NEW.raw_app_meta_data -> 'providers', '[]'::jsonb),
      'created_at', NEW.created_at,
      'email_confirmed_at', NEW.email_confirmed_at
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || alert_secret
    ),
    timeout_milliseconds := 5000
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'signup alert: % - continuing without alert', SQLERRM;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

DROP TRIGGER IF EXISTS on_auth_user_created_signup_alert ON auth.users;
--> statement-breakpoint

CREATE TRIGGER on_auth_user_created_signup_alert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_auth_user();
--> statement-breakpoint

REVOKE ALL ON FUNCTION public.notify_new_auth_user() FROM PUBLIC, anon, authenticated;
