-- =====================================================
-- SL-02.1 — Read-only inventory (no mutations)
-- =====================================================
-- Run against the target database (staging/production) BEFORE applying
-- migration 0062_business_identity_uniqueness.sql. Every statement is SELECT-only.
-- Requires migration 0061 (kyb_identity_verifications + verification_otps.user_id).
-- =====================================================

-- 1. Duplicate normalized RUC (tax_id) groups
--    Normalization matches the functional unique index: digits only.
SELECT
  regexp_replace(tax_id, '[^0-9]', '', 'g') AS normalized_tax_id,
  count(*) AS business_count,
  count(DISTINCT owner_id) AS distinct_owners,
  array_agg(id ORDER BY created_at) AS business_ids,
  array_agg(name ORDER BY created_at) AS business_names,
  array_agg(owner_id ORDER BY created_at) AS owner_ids,
  array_agg(tax_id ORDER BY created_at) AS raw_tax_ids
FROM public.businesses
WHERE tax_id IS NOT NULL
  AND regexp_replace(tax_id, '[^0-9]', '', 'g') <> ''
GROUP BY 1
HAVING count(*) > 1
ORDER BY business_count DESC, normalized_tax_id;

-- 2. Duplicate normalized WhatsApp numbers
--    Normalization matches the functional unique index: last 9 digits.
SELECT
  right(regexp_replace(whatsapp_number, '[^0-9]', '', 'g'), 9) AS normalized_phone,
  count(*) AS business_count,
  count(DISTINCT owner_id) AS distinct_owners,
  array_agg(id ORDER BY created_at) AS business_ids,
  array_agg(name ORDER BY created_at) AS business_names,
  array_agg(owner_id ORDER BY created_at) AS owner_ids,
  array_agg(whatsapp_number ORDER BY created_at) AS raw_phones
FROM public.businesses
WHERE whatsapp_number IS NOT NULL
  AND length(regexp_replace(whatsapp_number, '[^0-9]', '', 'g')) >= 9
GROUP BY 1
HAVING count(*) > 1
ORDER BY business_count DESC, normalized_phone;

-- 3. Businesses currently marked `verified` with insufficient server-side proof.
--    `fresh` = within the 24h KYB validity windows used by createBusinessAction.
--    Evidence classes:
--      reliable   -> fresh identity AND fresh phone proof
--      partial    -> only one of the two proofs is fresh
--      insufficient -> neither proof is fresh (expected for all pre-0061 rows)
WITH verified AS (
  SELECT
    b.id,
    b.name,
    b.owner_id,
    b.tax_id,
    b.whatsapp_number,
    b.verification_status,
    b.created_at,
    b.verification_data,
    k.id AS kyb_id,
    k.user_id AS kyb_user_id,
    k.verified_at AS kyb_verified_at,
    k.ruc_status,
    k.ruc_condition,
    (
      k.id IS NOT NULL
      AND k.user_id = b.owner_id
      AND upper(coalesce(k.ruc_status, '')) = 'ACTIVO'
      AND upper(coalesce(k.ruc_condition, '')) = 'HABIDO'
      AND k.verified_at >= now() - interval '24 hours'
      AND regexp_replace(coalesce(k.tax_id, ''), '[^0-9]', '', 'g')
          = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
    ) AS has_fresh_identity_proof,
    EXISTS (
      SELECT 1
      FROM public.verification_otps o
      WHERE o.user_id = b.owner_id
        AND o.verified = true
        AND o.verified_at >= now() - interval '24 hours'
        AND right(regexp_replace(coalesce(o.identifier, ''), '[^0-9]', '', 'g'), 9)
            = right(regexp_replace(coalesce(b.whatsapp_number, ''), '[^0-9]', '', 'g'), 9)
    ) AS has_fresh_phone_proof
  FROM public.businesses b
  LEFT JOIN public.kyb_identity_verifications k
    ON k.user_id = b.owner_id
   AND regexp_replace(k.tax_id, '[^0-9]', '', 'g')
       = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
  WHERE b.verification_status = 'verified'
)
SELECT
  *,
  CASE
    WHEN has_fresh_identity_proof AND has_fresh_phone_proof THEN 'reliable'
    WHEN has_fresh_identity_proof OR has_fresh_phone_proof THEN 'partial'
    ELSE 'insufficient'
  END AS evidence_class
FROM verified
ORDER BY evidence_class, created_at;

-- 4. Summary counts of verified businesses by evidence class
WITH verified AS (
  SELECT
    b.id,
    (
      k.id IS NOT NULL
      AND k.user_id = b.owner_id
      AND upper(coalesce(k.ruc_status, '')) = 'ACTIVO'
      AND upper(coalesce(k.ruc_condition, '')) = 'HABIDO'
      AND k.verified_at >= now() - interval '24 hours'
      AND regexp_replace(coalesce(k.tax_id, ''), '[^0-9]', '', 'g')
          = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
    ) AS has_fresh_identity_proof,
    EXISTS (
      SELECT 1
      FROM public.verification_otps o
      WHERE o.user_id = b.owner_id
        AND o.verified = true
        AND o.verified_at >= now() - interval '24 hours'
        AND right(regexp_replace(coalesce(o.identifier, ''), '[^0-9]', '', 'g'), 9)
            = right(regexp_replace(coalesce(b.whatsapp_number, ''), '[^0-9]', '', 'g'), 9)
    ) AS has_fresh_phone_proof
  FROM public.businesses b
  LEFT JOIN public.kyb_identity_verifications k
    ON k.user_id = b.owner_id
   AND regexp_replace(k.tax_id, '[^0-9]', '', 'g')
       = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
  WHERE b.verification_status = 'verified'
)
SELECT
  count(*) AS total_verified,
  count(*) FILTER (WHERE has_fresh_identity_proof AND has_fresh_phone_proof) AS reliable,
  count(*) FILTER (
    WHERE (has_fresh_identity_proof OR has_fresh_phone_proof)
      AND NOT (has_fresh_identity_proof AND has_fresh_phone_proof)
  ) AS partial,
  count(*) FILTER (
    WHERE NOT has_fresh_identity_proof AND NOT has_fresh_phone_proof
  ) AS insufficient
FROM verified;

-- =====================================================
-- SL-02.2 — Identidad personal (DNI) y autorización empresarial
-- =====================================================
-- Rows written before SL-02.2 have no `evidence.personalIdentity` nor
-- `evidence.authorization`; they classify as legacy here and are NOT modified.
-- `authorization_status` reads the last persisted authorization; note that
-- createBusinessAction recomputes authorization at creation time from the
-- stored personal identity + SUNAT representatives, so this inventory is an
-- approximate operational map, not the runtime verdict.
-- Requires migration 0061 (kyb_identity_verifications) only.

-- 5. Verified businesses classified by SL-02.2 dimensions
WITH verified AS (
  SELECT
    b.id,
    b.name,
    b.owner_id,
    b.tax_id,
    b.whatsapp_number,
    b.created_at,
    k.id AS kyb_id,
    k.user_id AS kyb_user_id,
    k.verified_at AS kyb_verified_at,
    k.ruc_status,
    k.ruc_condition,
    (
      k.id IS NOT NULL
      AND k.user_id = b.owner_id
      AND upper(coalesce(k.ruc_status, '')) = 'ACTIVO'
      AND upper(coalesce(k.ruc_condition, '')) = 'HABIDO'
      AND k.verified_at >= now() - interval '24 hours'
      AND regexp_replace(coalesce(k.tax_id, ''), '[^0-9]', '', 'g')
          = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
    ) AS commercial_fresh,
    (
      k.user_id = b.owner_id
      AND lower(coalesce(k.evidence->'personalIdentity'->>'status', '')) = 'verified'
      AND coalesce(k.evidence->'personalIdentity'->>'dni', '') <> ''
      AND coalesce(k.evidence->'personalIdentity'->>'nombreCompleto', '') <> ''
      AND coalesce(k.evidence->'personalIdentity'->>'verifiedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
      AND (k.evidence->'personalIdentity'->>'verifiedAt')::timestamptz >= now() - interval '24 hours'
    ) AS personal_identity_fresh,
    coalesce(nullif(k.evidence->'authorization'->>'status', ''), 'unverified')
      AS authorization_status
  FROM public.businesses b
  LEFT JOIN public.kyb_identity_verifications k
    ON k.user_id = b.owner_id
   AND regexp_replace(k.tax_id, '[^0-9]', '', 'g')
       = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
  WHERE b.verification_status = 'verified'
)
SELECT
  id,
  name,
  owner_id,
  tax_id,
  whatsapp_number,
  created_at,
  kyb_id,
  kyb_user_id,
  kyb_verified_at,
  ruc_status,
  ruc_condition,
  commercial_fresh,
  personal_identity_fresh,
  authorization_status,
  CASE
    WHEN authorization_status IN ('holder', 'representative') THEN 'authorized'
    WHEN authorization_status = 'documentation_required' THEN 'documentation_required'
    ELSE 'unverified'
  END AS authorization_class,
  CASE
    WHEN commercial_fresh
      AND personal_identity_fresh
      AND authorization_status IN ('holder', 'representative')
      THEN 'sl_02_2_full'
    WHEN commercial_fresh AND personal_identity_fresh
      THEN 'commercial_personal_no_authorization'
    WHEN commercial_fresh OR personal_identity_fresh
      THEN 'partial'
    ELSE 'legacy_no_sl_02_2_proof'
  END AS sl_02_2_class
FROM verified
ORDER BY sl_02_2_class, created_at;

-- 6. Summary counts of verified businesses by SL-02.2 dimension
WITH verified AS (
  SELECT
    (
      k.id IS NOT NULL
      AND k.user_id = b.owner_id
      AND upper(coalesce(k.ruc_status, '')) = 'ACTIVO'
      AND upper(coalesce(k.ruc_condition, '')) = 'HABIDO'
      AND k.verified_at >= now() - interval '24 hours'
      AND regexp_replace(coalesce(k.tax_id, ''), '[^0-9]', '', 'g')
          = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
    ) AS commercial_fresh,
    (
      k.user_id = b.owner_id
      AND lower(coalesce(k.evidence->'personalIdentity'->>'status', '')) = 'verified'
      AND coalesce(k.evidence->'personalIdentity'->>'dni', '') <> ''
      AND coalesce(k.evidence->'personalIdentity'->>'nombreCompleto', '') <> ''
      AND coalesce(k.evidence->'personalIdentity'->>'verifiedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
      AND (k.evidence->'personalIdentity'->>'verifiedAt')::timestamptz >= now() - interval '24 hours'
    ) AS personal_identity_fresh,
    coalesce(nullif(k.evidence->'authorization'->>'status', ''), 'unverified')
      AS authorization_status
  FROM public.businesses b
  LEFT JOIN public.kyb_identity_verifications k
    ON k.user_id = b.owner_id
   AND regexp_replace(k.tax_id, '[^0-9]', '', 'g')
       = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
  WHERE b.verification_status = 'verified'
)
SELECT
  count(*) AS total_verified,
  count(*) FILTER (
    WHERE commercial_fresh
      AND personal_identity_fresh
      AND authorization_status IN ('holder', 'representative')
  ) AS sl_02_2_full,
  count(*) FILTER (
    WHERE commercial_fresh
      AND personal_identity_fresh
      AND authorization_status NOT IN ('holder', 'representative')
  ) AS authorization_missing_or_pending,
  count(*) FILTER (WHERE commercial_fresh AND NOT personal_identity_fresh)
    AS missing_fresh_personal_identity,
  count(*) FILTER (WHERE NOT commercial_fresh) AS missing_fresh_commercial_proof,
  count(*) FILTER (WHERE authorization_status = 'documentation_required')
    AS documentation_required,
  count(*) FILTER (WHERE NOT personal_identity_fresh)
    AS without_fresh_personal_identity
FROM verified;
