import { describe, expect, it } from 'vitest';

import { evaluateBusinessAuthorization } from '../kybVerification';

const verifiedIdentity = {
  status: 'verified',
  dni: '12345678',
  nombreCompleto: 'JUAN PEREZ GARCIA',
};

const approvedDoc = {
  status: 'approved' as const,
  path: 'authorizations/user-1/20123456789/poder.pdf',
  dni: '12345678',
  submittedAt: '2026-12-24T10:00:00.000Z',
  reviewedAt: '2026-12-24T11:00:00.000Z',
  reviewedBy: 'admin-1',
};

describe('evaluateBusinessAuthorization', () => {
  it('reports unverified when the personal identity is missing or not verified', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'natural',
      razonSocial: 'JUAN PEREZ GARCIA',
      personalIdentity: { status: 'pending', dni: '12345678', nombreCompleto: 'JUAN PEREZ GARCIA' },
    });

    expect(result).toMatchObject({ status: 'unverified', basis: 'none', documentationPath: null });
  });

  it('authorizes a natural-person holder when the name matches the RUC holder', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'natural',
      razonSocial: 'JUAN PEREZ GARCIA',
      personalIdentity: verifiedIdentity,
    });

    expect(result).toMatchObject({
      status: 'holder',
      basis: 'ruc_holder',
      documentationPath: null,
    });
  });

  it('authorizes a juridica representative matching a registered representative', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [{ nombre: 'JUAN PEREZ GARCIA', numero_de_documento: '12345678' }],
      personalIdentity: verifiedIdentity,
    });

    expect(result).toMatchObject({
      status: 'representative',
      basis: 'registered_representative',
      matchedBy: 'document',
      documentationPath: null,
    });
  });

  it('requires documentation when no holder/representative matches and none is submitted', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [{ nombre: 'OTRA PERSONA', numero_de_documento: '87654321' }],
      personalIdentity: verifiedIdentity,
    });

    expect(result).toMatchObject({
      status: 'documentation_required',
      basis: 'none',
      documentationPath: null,
    });
  });

  it('exposes the pending path for a submitted document without authorizing', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [],
      personalIdentity: verifiedIdentity,
      documentedAuthorization: {
        status: 'submitted',
        path: approvedDoc.path,
        dni: '12345678',
        submittedAt: approvedDoc.submittedAt,
        reviewedAt: null,
        reviewedBy: null,
      },
    });

    expect(result).toMatchObject({
      status: 'documentation_required',
      basis: 'none',
      documentationPath: approvedDoc.path,
    });
  });

  it('does not authorize a rejected document', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [],
      personalIdentity: verifiedIdentity,
      documentedAuthorization: { ...approvedDoc, status: 'rejected' },
    });

    expect(result).toMatchObject({
      status: 'documentation_required',
      basis: 'none',
      documentationPath: null,
    });
  });

  it('authorizes via documented power only when the approved record is bound to the verified DNI', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [],
      personalIdentity: verifiedIdentity,
      documentedAuthorization: approvedDoc,
    });

    expect(result).toMatchObject({
      status: 'representative',
      basis: 'documented_power',
      documentationPath: approvedDoc.path,
    });
  });

  it('does not authorize when the verified DNI changed after approval', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      representatives: [],
      personalIdentity: { ...verifiedIdentity, dni: '99999999' },
      documentedAuthorization: approvedDoc,
    });

    expect(result).toMatchObject({
      status: 'documentation_required',
      basis: 'none',
      documentationPath: null,
    });
  });

  it('does not authorize an approved record without a path', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'natural',
      razonSocial: 'OTRO NOMBRE',
      personalIdentity: verifiedIdentity,
      documentedAuthorization: { ...approvedDoc, path: '' },
    });

    expect(result).toMatchObject({ status: 'documentation_required', basis: 'none' });
  });

  it('keeps a matched holder authorized even if an unrelated document is approved', () => {
    const result = evaluateBusinessAuthorization({
      personType: 'natural',
      razonSocial: 'JUAN PEREZ GARCIA',
      personalIdentity: verifiedIdentity,
      documentedAuthorization: approvedDoc,
    });

    expect(result).toMatchObject({
      status: 'holder',
      basis: 'ruc_holder',
      documentationPath: null,
    });
  });
});
