'use client';

import { checkCulqiReadiness } from '@/features/settings/actions/culqiReadiness';
import type { ReadinessResult } from '@/features/settings/lib/culqiReadiness';
import { Button, Icon, LinearProgress } from '@/shared/components/ui';
import { useCallback, useEffect, useState } from 'react';

interface CulqiReadinessCheckProps {
  businessId: string;
  /** When false, the approval CTA is hidden and replaced by an informational status (used for plans without Culqi access). */
  interactive?: boolean;
  /** Production keys are already validated by Culqi: show every check as passed and hide the pre-validation copy. */
  validated?: boolean;
}

export default function CulqiReadinessCheck({
  businessId,
  interactive = true,
  validated = false,
}: CulqiReadinessCheckProps) {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<ReadinessResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchReadiness = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await checkCulqiReadiness(businessId);
      setResult(data);
    } catch {
      setError('Error al verificar la preparación de tu tienda.');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    fetchReadiness();
  }, [fetchReadiness]);

  if (loading) {
    return (
      <div style={{ padding: '12px' }}>
        {Array.from({ length: 9 }).map((_, i) => (
          <div
            key={i}
            data-testid="skeleton-line"
            style={{
              height: '16px',
              borderRadius: '4px',
              background: 'var(--md-sys-color-outline-variant)',
              opacity: 0.4,
              marginBottom: '8px',
              animation: 'pulse 1.5s ease-in-out infinite',
            }}
          />
        ))}
        <style>{`@keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.15; } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: '12px',
          background: 'var(--md-sys-color-error-container)',
          borderRadius: '8px',
          textAlign: 'center',
        }}
      >
        <Icon size={20} style={{ color: 'var(--md-sys-color-error)' }}>
          error
        </Icon>
        <p
          style={{
            margin: '8px 0',
            fontSize: '13px',
            color: 'var(--md-sys-color-on-error-container)',
          }}
        >
          {error}
        </p>
        <Button variant="outlined" onClick={fetchReadiness}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!result) return null;

  const totalCount = result.checks.length;
  const displayChecks = validated
    ? result.checks.map((check) => ({
        ...check,
        passed: true,
        message: 'Validado por Culqi.',
      }))
    : result.checks;
  const passedCount = validated ? totalCount : result.passedCount;
  const progress = validated ? 100 : (passedCount / totalCount) * 100;

  const handleApprovalRequest = () => {
    if (interactive && result.ready) {
      // The Culqi affiliation/validation happens on Culqi's side; we take the
      // seller to the official registration page once the store is ready.
      window.open('https://afiliate.culqi.com', '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <>
      <style>{`
        @keyframes culqi-check-pop {
          0% { transform: scale(0.6); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); }
        }
        @keyframes culqi-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes culqi-fade-in {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div
        style={{
          margin: '16px 0 0',
          padding: '16px',
          background: validated
            ? 'linear-gradient(135deg, var(--md-sys-color-primary-container), var(--md-sys-color-surface-container-low))'
            : 'linear-gradient(135deg, var(--md-sys-color-surface-container-high), var(--md-sys-color-surface-container-low))',
          borderRadius: '16px',
          border: '1px solid var(--md-sys-color-outline-variant)',
          fontSize: '13px',
          lineHeight: 1.6,
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.06)',
        }}
      >
        {validated ? (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              margin: '0 0 12px',
              padding: '10px 12px',
              borderRadius: '12px',
              background:
                'linear-gradient(135deg, var(--md-sys-color-primary-container), var(--md-sys-color-tertiary-container))',
              color: 'var(--md-sys-color-on-primary-container)',
              fontWeight: 600,
              animation: 'culqi-float 3s ease-in-out infinite',
            }}
          >
            <Icon size={20} style={{ color: 'var(--md-sys-color-primary)' }}>
              verified
            </Icon>
            <span>Culqi conectado y validado</span>
          </div>
        ) : (
          <p style={{ margin: '0 0 8px', fontWeight: 500 }}>
            <Icon size={16} style={{ verticalAlign: 'middle', marginRight: '4px' }}>
              checklist
            </Icon>
            Antes de pedirle a Culqi que valide tu tienda
          </p>
        )}

        {/* Progress bar */}
        <div style={{ margin: '0 0 12px' }}>
          <LinearProgress value={progress} />
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '12px',
              color: 'var(--md-sys-color-on-surface-variant)',
            }}
          >
            {passedCount} de {totalCount} requisitos cumplidos
          </p>
        </div>

        {/* Check list */}
        <ul style={{ margin: 0, paddingLeft: '16px', listStyle: 'none' }}>
          {displayChecks.map((check, index) => (
            <li
              key={check.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '6px',
                marginBottom: '4px',
              }}
            >
              <Icon
                size={16}
                style={{
                  color: check.passed ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-error)',
                  flexShrink: 0,
                  marginTop: '2px',
                  animation: check.passed ? 'culqi-check-pop 0.45s ease-out both' : undefined,
                  animationDelay: check.passed ? `${index * 40}ms` : undefined,
                }}
              >
                {check.passed ? 'check_circle' : 'cancel'}
              </Icon>
              <div>
                <span style={{ fontWeight: 500 }}>{check.label}</span>
                {!check.passed && (
                  <span
                    style={{
                      display: 'block',
                      fontSize: '12px',
                      color: 'var(--md-sys-color-on-surface-variant)',
                    }}
                  >
                    {check.message}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>

        {/* Approval CTA — only rendered when actionable; otherwise a status row */}
        <div style={{ marginTop: '12px' }}>
          {validated ? (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                color: 'var(--md-sys-color-primary)',
                fontWeight: 500,
                animation: 'culqi-fade-in 0.4s ease-out both',
              }}
            >
              <Icon size={18}>check_circle</Icon>
              <span>Pagos activos con Culqi. Tus clientes ya pueden comprar.</span>
            </div>
          ) : result.ready && interactive ? (
            <Button variant="filled" onClick={handleApprovalRequest}>
              <Icon slot="icon" size={18}>
                credit_card
              </Icon>
              Solicitar aprobación Culqi
            </Button>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                color: 'var(--md-sys-color-on-surface-variant)',
              }}
            >
              <Icon size={16} style={{ flexShrink: 0 }}>
                {result.ready ? 'lock' : 'pending_actions'}
              </Icon>
              <span>
                {result.ready
                  ? 'Disponible en planes Lite Pago o Lite Plus.'
                  : `Faltan ${totalCount - passedCount} requisito(s) para solicitar la aprobación de Culqi.`}
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
