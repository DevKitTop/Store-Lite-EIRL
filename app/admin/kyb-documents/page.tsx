import { env } from '@/config/env';
import { db } from '@/core/database/client';
import { kybIdentityVerifications } from '@/core/database/schema';
import { createClient } from '@/lib/supabase/server';
import { sql } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import AuthorizationReviewClient, {
  type PendingAuthorizationItem,
} from './AuthorizationReviewClient';

export const dynamic = 'force-dynamic';

function resolvePersonType(row: {
  personType: string | null;
  taxId: string;
}): 'natural' | 'juridica' {
  if (row.personType === 'juridica') return 'juridica';
  if (row.personType === 'natural') return 'natural';
  return row.taxId.replace(/\D/g, '').startsWith('20') ? 'juridica' : 'natural';
}

/**
 * SL-02.2 — platform-admin review screen for pending documented-authorization
 * submissions. Access is gated server-side against `PLATFORM_ADMIN_IDS`; a
 * non-admin or unknown user gets a 404 (fail-closed, no data fetched).
 */
export default async function KybAuthorizationReviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !env.platformAdminIds.includes(user.id)) {
    notFound();
  }

  const rows = await db
    .select({
      id: kybIdentityVerifications.id,
      taxId: kybIdentityVerifications.taxId,
      personType: kybIdentityVerifications.personType,
      razonSocial: kybIdentityVerifications.razonSocial,
      evidence: kybIdentityVerifications.evidence,
    })
    .from(kybIdentityVerifications)
    .where(
      sql`${kybIdentityVerifications.evidence}->'documentedAuthorization'->>'status' = 'submitted'`,
    )
    .orderBy(
      sql`${kybIdentityVerifications.evidence}->'documentedAuthorization'->>'submittedAt' ASC`,
    )
    .limit(100);

  const items: PendingAuthorizationItem[] = rows.map((row) => ({
    verificationId: row.id,
    taxId: row.taxId,
    personType: resolvePersonType(row),
    razonSocial: row.razonSocial,
    dni: row.evidence?.documentedAuthorization?.dni ?? row.evidence?.personalIdentity?.dni ?? null,
    submittedAt: row.evidence?.documentedAuthorization?.submittedAt ?? null,
  }));

  return (
    <main
      style={{
        minHeight: '100vh',
        width: '100%',
        padding: '32px 20px',
        backgroundColor: 'var(--md-sys-color-surface)',
        color: 'var(--md-sys-color-on-surface)',
      }}
    >
      <div style={{ maxWidth: '760px', margin: '0 auto', display: 'grid', gap: '20px' }}>
        <header style={{ display: 'grid', gap: '6px' }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            Revisión de autorizaciones documentadas (KYB)
          </h1>
          <p style={{ margin: 0, color: 'var(--md-sys-color-on-surface-variant)' }}>
            Envíos pendientes de vendedores cuyo DNI verificado no coincide con el titular ni con un
            representante registrado. Aprobar no asigna `verified` por sí solo.
          </p>
        </header>
        <AuthorizationReviewClient items={items} />
      </div>
    </main>
  );
}
