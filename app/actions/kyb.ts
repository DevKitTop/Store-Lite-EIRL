// =====================================================
// KYB SERVER ACTIONS (Re-export)
// =====================================================
// Description: Barrel file to maintain import path '@/app/actions/kyb'
// Actual implementation lives in src/features/business/actions/kybActions.ts
// =====================================================

export {
  getAuthorizationDocumentUrlAction,
  requestOtpAction,
  reviewAuthorizationDocumentAction,
  uploadAuthorizationDocumentAction,
  verifyIdentityAction,
  verifyOtpAction,
  verifyPersonalIdentityAction,
} from '@/features/business/actions/kybActions';
