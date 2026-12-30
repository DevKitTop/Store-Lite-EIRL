'use client';

import { Button } from '@/shared/components/ui';
import {
  getAuthorizationDocumentUrlAction,
  reviewAuthorizationDocumentAction,
} from '@app/actions/kyb';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export interface PendingAuthorizationItem {
  verificationId: string;
  taxId: string;
  personType: 'natural' | 'juridica';
  razonSocial: string | null;
  dni: string | null;
  submittedAt: string | null;
}

interface AuthorizationReviewClientProps {
  items: PendingAuthorizationItem[];
}

interface Feedback {
  type: 'error' | 'success';
  message: string;
}

function formatSubmittedAt(value: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  try {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'America/Lima',
    }).format(parsed);
  } catch {
    return value;
  }
}

export default function AuthorizationReviewClient({ items }: AuthorizationReviewClientProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function handleView(item: PendingAuthorizationItem) {
    setBusyId(item.verificationId);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('verificationId', item.verificationId);
      const result = await getAuthorizationDocumentUrlAction(formData);
      if ('error' in result) {
        setFeedback({ type: 'error', message: result.error ?? 'Error inesperado.' });
        return;
      }
      window.open(result.data.url, '_blank', 'noopener,noreferrer');
      setFeedback({
        type: 'success',
        message: `Enlace temporal generado (vence en ${result.data.expiresInSeconds} segundos).`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecision(item: PendingAuthorizationItem, decision: 'approved' | 'rejected') {
    setBusyId(item.verificationId);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('verificationId', item.verificationId);
      formData.append('decision', decision);
      const result = await reviewAuthorizationDocumentAction(formData);
      if ('error' in result) {
        setFeedback({ type: 'error', message: result.error ?? 'Error inesperado.' });
        return;
      }
      setFeedback({
        type: 'success',
        message:
          decision === 'approved'
            ? 'Documentación aprobada. El vendedor aún debe completar la verificación fresca para quedar verified.'
            : 'Documentación rechazada. El vendedor sigue en documentation_required.',
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {feedback && (
        <p
          role="status"
          style={{
            margin: 0,
            padding: '12px 16px',
            borderRadius: '12px',
            color:
              feedback.type === 'error'
                ? 'var(--md-sys-color-error)'
                : 'var(--md-sys-color-on-surface)',
            backgroundColor:
              feedback.type === 'error'
                ? 'var(--md-sys-color-error-container)'
                : 'var(--md-sys-color-surface-container-high)',
          }}
        >
          {feedback.message}
        </p>
      )}

      {items.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--md-sys-color-on-surface-variant)' }}>
          No hay documentación de autorización pendiente de revisión.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '12px' }}>
          {items.map((item) => {
            const busy = busyId === item.verificationId;
            return (
              <li
                key={item.verificationId}
                style={{
                  padding: '16px',
                  borderRadius: '16px',
                  border: '1px solid var(--md-sys-color-outline-variant)',
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <strong>{item.razonSocial || 'Razón social no disponible'}</strong>
                <span>
                  RUC: {item.taxId} ·{' '}
                  {item.personType === 'juridica' ? 'Persona jurídica' : 'Persona natural'}
                </span>
                <span>DNI verificado: {item.dni || '—'}</span>
                <span>Enviado: {formatSubmittedAt(item.submittedAt)}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                  <Button variant="tonal" disabled={busy} onClick={() => handleView(item)}>
                    Ver documento
                  </Button>
                  <Button
                    variant="filled"
                    disabled={busy}
                    onClick={() => handleDecision(item, 'approved')}
                  >
                    Aprobar
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={busy}
                    onClick={() => handleDecision(item, 'rejected')}
                  >
                    Rechazar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
