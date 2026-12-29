-- =====================================================
-- 0062 - Business identity uniqueness (SL-02.1)
-- =====================================================
-- Enforces global uniqueness of normalized RUC and WhatsApp numbers at the
-- database level so concurrent business creations cannot bypass the
-- application-level duplicate checks.
--
-- Normalization:
--   * tax_id: digits only (strips spaces, dashes, etc.)
--   * whatsapp_number: last 9 digits (Peruvian mobile identifier; handles
--     +51..., 51..., plain 9-digit storage variants)
--
-- The DO blocks fail fast if duplicate normalized values already exist,
-- because a unique index cannot be created until those rows are reconciled.
-- Run the read-only inventory in docs/security/sl-02-1-inventory.sql first.
--
-- ADDITIVE and IDEMPOTENT.
-- =====================================================

DO $$
DECLARE
  dup_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'businesses_tax_id_normalized_uidx'
      AND n.nspname = 'public'
  ) THEN
    SELECT count(*) INTO dup_count
    FROM (
      SELECT regexp_replace(tax_id, '[^0-9]', '', 'g') AS normalized_tax_id
      FROM public.businesses
      WHERE tax_id IS NOT NULL
        AND regexp_replace(tax_id, '[^0-9]', '', 'g') <> ''
      GROUP BY 1
      HAVING count(*) > 1
    ) duplicates;

    IF dup_count > 0 THEN
      RAISE EXCEPTION 'Cannot create businesses_tax_id_normalized_uidx: % duplicate normalized RUC group(s) exist. Reconcile duplicates before applying 0062.', dup_count;
    END IF;
  END IF;
END $$;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "businesses_tax_id_normalized_uidx"
  ON "public"."businesses" USING btree ((regexp_replace("tax_id", '[^0-9]', '', 'g')))
  WHERE "tax_id" IS NOT NULL
    AND regexp_replace("tax_id", '[^0-9]', '', 'g') <> '';
--> statement-breakpoint

DO $$
DECLARE
  dup_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'businesses_whatsapp_normalized_uidx'
      AND n.nspname = 'public'
  ) THEN
    SELECT count(*) INTO dup_count
    FROM (
      SELECT right(regexp_replace(whatsapp_number, '[^0-9]', '', 'g'), 9) AS normalized_phone
      FROM public.businesses
      WHERE whatsapp_number IS NOT NULL
        AND length(regexp_replace(whatsapp_number, '[^0-9]', '', 'g')) >= 9
      GROUP BY 1
      HAVING count(*) > 1
    ) duplicates;

    IF dup_count > 0 THEN
      RAISE EXCEPTION 'Cannot create businesses_whatsapp_normalized_uidx: % duplicate normalized phone group(s) exist. Reconcile duplicates before applying 0062.', dup_count;
    END IF;
  END IF;
END $$;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "businesses_whatsapp_normalized_uidx"
  ON "public"."businesses" USING btree ((right(regexp_replace("whatsapp_number", '[^0-9]', '', 'g'), 9)))
  WHERE "whatsapp_number" IS NOT NULL
    AND length(regexp_replace("whatsapp_number", '[^0-9]', '', 'g')) >= 9;
