# Security alert: new auth user signup

Alerts the operator whenever a row is inserted into `auth.users` (any provider:
`email`, `google`, `facebook`, ...). Added after an unsolicited email signup
reached production through the public `/auth/v1/signup` endpoint.

## Flow

```
auth.users AFTER INSERT
  -> public.notify_new_auth_user()      (migration 0064, SECURITY DEFINER)
  -> pg_net net.http_post
  -> POST /api/security/new-user        (Authorization: Bearer <CRON_SECRET>)
  -> Resend email to SECURITY_ALERT_EMAIL + Sentry message (tag: event=auth.new_user)
```

The trigger never blocks signup: every failure (missing extensions, missing
Vault secrets, `pg_net` errors) is caught and only raises a database WARNING.
The payload includes `user_id`, `email`, `phone`, `provider`, `providers`,
`created_at` and `email_confirmed_at`.

## Activation (production)

1. Apply migration `migrations/0064_auth_signup_alert.sql`. It enables
   `pg_net` and `supabase_vault`, creates `public.notify_new_auth_user()` and
   attaches `on_auth_user_created_signup_alert` to `auth.users`.
2. Store the two values in Supabase Vault (Project Settings -> Vault, or SQL):

   ```sql
   select vault.create_secret(
     'https://storelite.app/api/security/new-user',
     'signup_alert_url'
   );
   select vault.create_secret(
     '<same value as CRON_SECRET>',
     'signup_alert_secret'
   );
   ```

   Update the secret value in the Vault dashboard when rotating
   `CRON_SECRET`.

3. Optionally set `SECURITY_ALERT_EMAIL` in the deployment environment. When
   unset, alerts go to the operator address already used by feedback
   notifications (`devkittopsac@gmail.com`).
4. Verify the endpoint accepts the secret:

   ```bash
   curl -i -X POST https://storelite.app/api/security/new-user \
     -H "Authorization: Bearer $CRON_SECRET" \
     -H "Content-Type: application/json" \
     -d '{"user_id":"test","provider":"test"}'
   # -> 200 {"success":true} and one alert email
   ```

   Without the header (or with a wrong token) the endpoint returns `401`.

## Troubleshooting

- No alert and a `signup alert:` WARNING in Postgres logs: Vault secrets or
  extensions are missing, or `pg_net` failed; signup still succeeded.
- Inspect recent `pg_net` responses:
  `select id, status_code, content, created from net._http_response order by created desc limit 10;`
- No Resend email: check `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and
  `SECURITY_ALERT_EMAIL` in the deployment environment.
- Sentry: filter by tag `event:auth.new_user` (the event carries provider and
  user id only; the email lives in the Resend message).

## Noise control (future)

The alert fires for every provider. If OAuth signups become noisy, add a
condition to the trigger function, for example
`WHEN (NEW.raw_app_meta_data ->> 'provider' IS DISTINCT FROM 'google')`, or
filter inside `sendNewUserSignupAlert`.
