import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockRefresh = vi.fn();
const mockGetDocumentUrl = vi.fn();
const mockReviewDocument = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock('@app/actions/kyb', () => ({
  getAuthorizationDocumentUrlAction: (...args: unknown[]) => mockGetDocumentUrl(...args),
  reviewAuthorizationDocumentAction: (...args: unknown[]) => mockReviewDocument(...args),
}));

import AuthorizationReviewClient, {
  type PendingAuthorizationItem,
} from '@/app/admin/kyb-documents/AuthorizationReviewClient';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const ITEM: PendingAuthorizationItem = {
  verificationId: '22222222-2222-4222-8222-222222222222',
  taxId: '20123456789',
  personType: 'juridica',
  razonSocial: 'ACME CORPORACION S.A.C.',
  dni: '12345678',
  submittedAt: '2026-12-25T12:00:00.000Z',
};

describe('AuthorizationReviewClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'open').mockReturnValue(null);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows an empty state when there are no pending submissions', () => {
    render(<AuthorizationReviewClient items={[]} />);
    expect(
      screen.getByText('No hay documentación de autorización pendiente de revisión.'),
    ).toBeDefined();
  });

  it('opens the short-lived signed URL for an admin viewing a document', async () => {
    mockGetDocumentUrl.mockResolvedValue({
      success: true,
      data: { url: 'https://signed.example/doc.pdf', expiresInSeconds: 60 },
    });
    render(<AuthorizationReviewClient items={[ITEM]} />);

    fireEvent.click(screen.getByText('Ver documento'));

    await waitFor(() => {
      expect(mockGetDocumentUrl).toHaveBeenCalledTimes(1);
      expect(window.open).toHaveBeenCalledWith(
        'https://signed.example/doc.pdf',
        '_blank',
        'noopener,noreferrer',
      );
    });
    expect(screen.getByRole('status').textContent).toContain('60 segundos');
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('submits the approval decision and refreshes the pending list', async () => {
    mockReviewDocument.mockResolvedValue({
      success: true,
      data: { authorization: { status: 'representative', basis: 'documented_power' } },
    });
    render(<AuthorizationReviewClient items={[ITEM]} />);

    fireEvent.click(screen.getByText('Aprobar'));

    await waitFor(() => {
      expect(mockReviewDocument).toHaveBeenCalledTimes(1);
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
    const formData = mockReviewDocument.mock.calls[0][0] as FormData;
    expect(formData.get('verificationId')).toBe(ITEM.verificationId);
    expect(formData.get('decision')).toBe('approved');
    expect(screen.getByRole('status').textContent).toContain('Documentación aprobada');
  });

  it('submits a rejection decision', async () => {
    mockReviewDocument.mockResolvedValue({
      success: true,
      data: { authorization: { status: 'documentation_required', basis: 'none' } },
    });
    render(<AuthorizationReviewClient items={[ITEM]} />);

    fireEvent.click(screen.getByText('Rechazar'));

    await waitFor(() => expect(mockReviewDocument).toHaveBeenCalledTimes(1));
    const formData = mockReviewDocument.mock.calls[0][0] as FormData;
    expect(formData.get('decision')).toBe('rejected');
    expect(screen.getByRole('status').textContent).toContain('Documentación rechazada');
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows the server error and does not refresh when review fails', async () => {
    mockReviewDocument.mockResolvedValue({
      error: 'No autorizado para revisar documentación de autorización.',
    });
    render(<AuthorizationReviewClient items={[ITEM]} />);

    fireEvent.click(screen.getByText('Aprobar'));

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        'No autorizado para revisar documentación de autorización.',
      ),
    );
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
