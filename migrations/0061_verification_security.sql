-- =====================================================
-- 0061 - KYB verification security (SL-02)
-- =====================================================
-- SL-02 hardening:
--   * verification_otps gains user_id + verified_at so OTP requests and
--     verifications are bound to the authenticated user (and a newer verified
--     OTP can replace an older one for the same identifier);
--   * kyb_identity_verifications records server-side RUC verification evidence
--     (result, dates, representatives) per user, required before a business may
--     be created as `verified`.
--
-- ADDITIVE and IDEMPOTENT.
-- =====================================================

ALTER TABLE "public"."verification_otps"
  ADD COLUMN IF NOT EXISTS "user_id" uuid;
--> statement-breakpoint

ALTER TABLE "public"."verification_otps"
  ADD COLUMN IF NOT EXISTS "verified_at" timestamp with time zone;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "verification_otps_user_id_idx"
  ON "public"."verification_otps" USING btree ("user_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "verification_otps_lookup_idx"
  ON "public"."verification_otps" USING btree ("identifier", "user_id", "verified");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "public"."kyb_identity_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "tax_id" text NOT NULL,
  "person_type" text,
  "ruc_status" text,
  "ruc_condition" text,
  "razon_social" text,
  "evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "verified_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "kyb_identity_verifications_user_tax_idx"
  ON "public"."kyb_identity_verifications" USING btree ("user_id", "tax_id");
--> statement-breakpoint

ALTER TABLE "public"."kyb_identity_verifications" ENABLE ROW LEVEL SECURITY;
