'use client';

import { getErrorMessage } from '@/utils/errors';
import {
  uploadAuthorizationDocumentAction,
  verifyIdentityAction,
  verifyPersonalIdentityAction,
} from '@app/actions/kyb';
import { useState } from 'react';
import { checkTaxIdExistsAction } from '../actions';
import type { BusinessData } from '../types';

export interface UseRucVerificationOptions {
  formData: BusinessData;
  onChange: (field: keyof BusinessData, value: string) => void;
  onVerificationChange?: (isVerified: boolean) => void;
}

export function useRucVerification({
  formData,
  onChange,
  onVerificationChange,
}: UseRucVerificationOptions) {
  const [isRucVerified, setIsRucVerified] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Modal states for validation
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [dniData, setDniData] = useState({ dni: '', fullName: '' });
  const [businessData, setBusinessData] = useState({
    name: '',
    departamento: '',
    provincia: '',
    distrito: '',
  });
  // NEW: State for PJ Representative validation
  const [pjRepData, setPjRepData] = useState({ dni: '', fullName: '' });
  const [isValidatingRep, setIsValidatingRep] = useState(false);
  // SL-02.2: documented-authorization upload state
  const [authorizationDocumentRequired, setAuthorizationDocumentRequired] = useState(false);
  const [isUploadingAuthorizationDocument, setIsUploadingAuthorizationDocument] = useState(false);
  const [authorizationDocumentMessage, setAuthorizationDocumentMessage] = useState<string | null>(
    null,
  );

  // State to hold RUC verification result
  const [verificationResult, setVerificationResult] = useState<any | null>(null);

  // Handle RUC verification via API
  const handleVerifyRuc = async () => {
    if (!formData.taxId || formData.taxId.length !== 11) return;

    // NOTE: Prefix validation ("10" vs "20") removed because:
    // 1. Some PN RUCs start with "20" (foreigners, special cases)
    // 2. We now use `tipo_contribuyente` from API to detect PN vs PJ
    // 3. The backend validates this strictly in kybActions.ts

    setIsVerifying(true);
    setVerifyError(null);

    try {
      const formDataObj = new FormData();
      formDataObj.append('documentNumber', formData.taxId);
      // IMPORTANT: We NO LONGER send personType - backend DETECTS it from tipo_contribuyente

      const result = await verifyIdentityAction(formDataObj);

      if (result.error) {
        setVerifyError(result.error);
        return;
      }

      const verificationData = result.data as
        | (typeof result.data & {
            representatives?: any[];
            representativesJson?: string;
          })
        | undefined;

      // Parse representatives JSON string if it exists (PJ only)
      if (verificationData?.representativesJson) {
        try {
          verificationData.representatives = JSON.parse(verificationData.representativesJson);
        } catch (_parseError) {
          verificationData.representatives = [];
        }
      }

      setIsRucVerified(true);
      setVerificationResult(verificationData);

      // Check if this RUC is already registered in our platform.
      // SL-02.2: an unavailable check MUST NOT be read as "RUC available".
      const checkResult = await checkTaxIdExistsAction(formData.taxId);
      if (checkResult.status === 'unavailable') {
        setIsRucVerified(false);
        setVerificationResult(null);
        onVerificationChange?.(false);
        const unavailableMessage =
          checkResult.reason === 'rate_limited'
            ? 'Demasiadas consultas. Intenta nuevamente en unos minutos.'
            : checkResult.reason === 'unauthenticated'
              ? 'Tu sesión expiró. Iniciá sesión nuevamente para continuar.'
              : 'No se pudo comprobar si el RUC ya está registrado. Intenta nuevamente en unos minutos.';
        setVerifyError(unavailableMessage);
        return;
      }
      if (checkResult.exists) {
        setIsRucVerified(false);
        setVerificationResult(null);
        onVerificationChange?.(false);
        setVerifyError(
          'Este RUC ya está registrado en la plataforma. Si creés que es un error, contactá al soporte.',
        );
        return;
      }

      // AUTO-SET personType from backend detection (NOT user selection)
      const detectedPersonType = verificationData?.personType || 'natural';
      onChange('personType', detectedPersonType); // ← UPDATE the form data

      // ALWAYS set location fields (for BOTH PN and PJ) IMMEDIATELY after verification
      // This ensures data shows in Step 3 when modal opens
      if (verificationData) {
        onChange('departamento', verificationData.departamento || '');
        onChange('provincia', verificationData.provincia || '');
        onChange('distrito', verificationData.distrito || '');
        // Use the street address from SUNAT directly (rucInfo.direccion),
        // NOT a concatenation of departamento/provincia/distrito
        onChange('address', verificationData.address || '');
      }

      // Reset validation fields - user MUST type them manually
      // NOTE: personType comes from API in ENGLISH ("natural", "juridica")
      if (detectedPersonType === 'natural') {
        // For PN: Suggest the name from SUNAT, but let user type DNI manually
        setDniData({
          dni: '', // ← USER MUST TYPE THEIR 8-DIGIT DNI (not the 11-digit RUC!)
          fullName: '', // ← USER MUST TYPE THEIR NAME to confirm identity
        });

        // Personal identity is validated server-side via DNI before Step 1
        // counts as verified; do NOT mark verified from RUC alone.
        onVerificationChange?.(false);
      } else {
        // For PJ: User must type representative's DNI and name
        setPjRepData({
          dni: '',
          fullName: '',
        });
      }

      // For BOTH person types: Open validation modal
      setShowValidationModal(true);
    } catch (err: unknown) {
      setVerifyError(getErrorMessage(err, 'Error al verificar'));
    } finally {
      setIsVerifying(false);
    }
  };

  /**
   * SL-02.2: verify the user's personal identity (DNI via JSON.pe) against the
   * RUC holder/representatives. Resolves to `{ ok: false, error }` when the
   * DNI/name do not match or documented authorization is required.
   */
  const handleValidatePersonalIdentity = async (dni: string, fullName: string) => {
    setIsValidatingRep(true);
    try {
      const payload = new FormData();
      payload.append('taxId', formData.taxId);
      payload.append('dni', dni.replace(/\D/g, ''));
      payload.append('fullName', fullName);

      const result = await verifyPersonalIdentityAction(payload);
      if (result.error) {
        setVerifyError(result.error);
        return { ok: false as const, error: result.error };
      }

      const data = result.data as
        | {
            personalIdentity?: unknown;
            authorization?: { status?: string };
          }
        | undefined;
      if (data?.authorization?.status === 'documentation_required') {
        setAuthorizationDocumentRequired(true);
        setAuthorizationDocumentMessage(null);
        const error =
          'Tu identidad no coincide con el titular o representante registrado. Subí la documentación de autorización para que un administrador la revise.';
        setVerifyError(error);
        return { ok: false as const, error };
      }

      setAuthorizationDocumentRequired(false);
      setAuthorizationDocumentMessage(null);
      setVerificationResult((prev: any) => ({
        ...(prev ?? {}),
        personalIdentity: data?.personalIdentity,
        authorization: data?.authorization,
      }));
      setVerifyError(null);
      return { ok: true as const };
    } catch (err: unknown) {
      const error = getErrorMessage(err, 'Error al validar la identidad personal');
      setVerifyError(error);
      return { ok: false as const, error };
    } finally {
      setIsValidatingRep(false);
    }
  };

  /**
   * SL-02.2: submit an authorization document (power of attorney / letter) for
   * admin review. Success shows a pending-review message; it does NOT unlock
   * the wizard on its own.
   */
  const handleUploadAuthorizationDocument = async (file: File | null) => {
    if (!file) {
      setVerifyError('Seleccioná un archivo de autorización (PDF o imagen).');
      return { ok: false as const, error: 'Seleccioná un archivo de autorización (PDF o imagen).' };
    }
    setIsUploadingAuthorizationDocument(true);
    setVerifyError(null);
    setAuthorizationDocumentMessage(null);
    try {
      const payload = new FormData();
      payload.append('taxId', formData.taxId);
      payload.append('file', file);
      const result = await uploadAuthorizationDocumentAction(payload);
      if (result.error) {
        setVerifyError(result.error);
        return { ok: false as const, error: result.error };
      }
      const message =
        'Documentación enviada. Queda pendiente de revisión; cuando un administrador la apruebe, podrás confirmar tu identidad nuevamente.';
      setAuthorizationDocumentMessage(message);
      return { ok: true as const };
    } catch (err: unknown) {
      const error = getErrorMessage(err, 'Error al enviar la documentación');
      setVerifyError(error);
      return { ok: false as const, error };
    } finally {
      setIsUploadingAuthorizationDocument(false);
    }
  };

  return {
    isRucVerified,
    isVerifying,
    verifyError,
    showValidationModal,
    verificationResult,
    dniData,
    pjRepData,
    isValidatingRep,
    authorizationDocumentRequired,
    isUploadingAuthorizationDocument,
    authorizationDocumentMessage,
    handleVerifyRuc,
    handleValidatePersonalIdentity,
    handleUploadAuthorizationDocument,
    setVerifyError,
    setShowValidationModal,
    setDniData,
    setPjRepData,
    setIsRucVerified,
  };
}
