-- =====================================================
-- 0060 - Storage inventory audit logs (kardex)
-- =====================================================
-- Records stock changes initiated from /storage (create, edit, bulk, import)
-- with actor user ID, previous/new stock, and product title snapshot.
-- RLS is enabled with zero policies (server-only access via Drizzle;
-- PostgREST anon/authenticated clients are denied).
--
-- ADDITIVE and IDEMPOTENT.
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."inventory_audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "business_id" uuid NOT NULL REFERENCES "public"."businesses"("id") ON DELETE CASCADE,
  "product_id" uuid REFERENCES "public"."products"("id") ON DELETE SET NULL,
  "product_title" text NOT NULL,
  "actor_user_id" uuid NOT NULL,
  "source" text NOT NULL,
  "previous_stock" integer NOT NULL,
  "new_stock" integer NOT NULL,
  "delta" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "idx_inventory_audit_logs_business_created"
  ON "public"."inventory_audit_logs" USING btree ("business_id", "created_at" DESC);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "idx_inventory_audit_logs_product_id"
  ON "public"."inventory_audit_logs" USING btree ("product_id");
--> statement-breakpoint

ALTER TABLE "public"."inventory_audit_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
