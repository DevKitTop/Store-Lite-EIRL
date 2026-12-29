-- =====================================================
-- 0063 - Private bucket for KYB authorization documents (SL-02.2)
-- =====================================================
-- Stores authorization evidence (power of attorney / authorization letters)
-- uploaded by the authenticated business owner and reviewed by a platform
-- admin. The bucket is private: only the service role (which bypasses RLS)
-- reads/writes it. There are no permissive storage.objects policies for it;
-- the public-read policy only covers buckets marked public = true.
--
-- ADDITIVE and IDEMPOTENT.
-- =====================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('kyb-documents', 'kyb-documents', false)
ON CONFLICT (id) DO UPDATE SET public = false;
