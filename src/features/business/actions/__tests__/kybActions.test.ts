import { beforeEach, describe, expect, it, vi } from 'vitest';

interface LooseRecord {
  [key: string]: LooseRecord;
}

interface InsertMockResult {
  value: {
    values: {
      mock: {
        calls: [Record<string, unknown>][];
        results: { value: { onConflictDoUpdate?: unknown } }[];
      };
    };
  };
}

interface UpdateMockResult {
  value: {
    set: {
      mock: {
        calls: LooseRecord[][];
      };
    };
  };
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockGetUser = vi.fn();
const mockCheckRateLimitFailClosed = vi.fn();
const adminStorageMocks = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
}));
const mockAdminUpload = adminStorageMocks.upload;
const mockAdminRemove = adminStorageMocks.remove;
const mockAdminCreateSignedUrl = adminStorageMocks.createSignedUrl;
const SIGNED_DOCUMENT_URL = 'https://signed.example/kyb-documents/poder.pdf';
const mockEnv = vi.hoisted(() => ({
  platformAdminIds: [] as string[],
  supabaseUrl: 'https://example.supabase.co',
  supabaseServiceRoleKey: 'service-role-key',
}));

vi.mock('@/config/env', () => ({ env: mockEnv }));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    storage: {
      from: vi.fn(() => ({
        upload: adminStorageMocks.upload,
        remove: adminStorageMocks.remove,
        createSignedUrl: adminStorageMocks.createSignedUrl,
      })),
    },
  })),
}));

vi.mock('@/lib/rateLimit', () => ({
  checkRateLimitFailClosed: (...args: unknown[]) => mockCheckRateLimitFailClosed(...args),
  checkRateLimitAsync: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

beforeEach(() => {
  mockCheckRateLimitFailClosed.mockResolvedValue({
    allowed: true,
    remaining: 9,
    resetInMs: 60_000,
    unavailable: false,
  });
  mockEnv.platformAdminIds = [];
  mockAdminUpload.mockResolvedValue({ error: null });
  mockAdminRemove.mockResolvedValue({ error: null });
  mockAdminCreateSignedUrl.mockResolvedValue({
    data: { signedUrl: SIGNED_DOCUMENT_URL },
    error: null,
  });
});

vi.mock('@/core/database/client', () => ({
  db: {
    query: {
      businesses: {
        findFirst: vi.fn(),
      },
      kybIdentityVerifications: {
        findFirst: vi.fn(),
      },
    },
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          then: vi.fn((cb) => cb([{ count: 0 }])), // For rate limiting check
          limit: vi.fn(() => []), // For old check, just in case
          orderBy: vi.fn(() => ({
            limit: vi.fn(() => []),
          })),
        })),
      })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn(() => ({
        onConflictDoUpdate: vi.fn().mockResolvedValue(undefined),
      })),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn().mockResolvedValue(undefined),
      })),
    })),
  },
}));

vi.mock('@/lib/twilio/client', () => ({
  sendOtpViaVerify: vi.fn(() => ({ status: 'pending' })),
  checkOtpViaVerify: vi.fn(() => ({ valid: true })),
}));

vi.mock('@/lib/factiliza/client', () => ({
  getRucInfo: vi.fn(),
  getRucRepresentatives: vi.fn(),
  getDniInfo: vi.fn(),
}));

const { db } = await import('@/core/database/client');
const mockedDb = vi.mocked(db);
const twilioClient = await import('@/lib/twilio/client');
const factilizaClient = await import('@/lib/factiliza/client');

function firstInsertResult() {
  return mockedDb.insert.mock.results[0] as unknown as InsertMockResult;
}

function firstUpdateSetValues() {
  return (mockedDb.update.mock.results[0] as unknown as UpdateMockResult).value.set.mock
    .calls[0][0];
}

function authenticateAs(userId = 'user-1') {
  mockGetUser.mockResolvedValue({
    data: { user: { id: userId, email: 'seller@example.com' } },
    error: null,
  });
}

function buildOtpFormData(identifier = '999888777') {
  const formData = new FormData();
  formData.append('identifier', identifier);
  formData.append('type', 'phone');
  formData.append('countryPrefix', '+51');
  return formData;
}

// ── requestOtpAction ──────────────────────────────────────────────────────────

function defaultSelectImplementation() {
  return () =>
    ({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnValue({
        then: vi.fn((cb) => cb([{ count: 0 }])),
        limit: vi.fn(() => []),
        orderBy: vi.fn(() => ({ limit: vi.fn(() => []) })),
      }),
    }) as never;
}

describe('requestOtpAction', () => {
  it('rejects unauthenticated requests without touching Twilio or the DB', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { requestOtpAction } = await import('../kybActions');
    const result = await requestOtpAction(buildOtpFormData());

    expect(result).toEqual({
      error: 'No autorizado. Iniciá sesión para solicitar el código.',
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
    expect(twilioClient.sendOtpViaVerify).not.toHaveBeenCalled();
  });

  it('returns an error if the phone is already registered to an active business', async () => {
    vi.clearAllMocks();
    authenticateAs();

    // Rate limit check passes (select returns count 0)
    vi.mocked(mockedDb.select).mockImplementation(
      () =>
        ({
          from: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnValue({
            then: vi.fn((cb) => cb([{ count: 0 }])),
          }),
        }) as never,
    );

    // Mock existing business
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue({
      id: 'existing-business-id',
    } as never);

    const { requestOtpAction } = await import('../kybActions');
    const result = await requestOtpAction(buildOtpFormData());

    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toMatch(/registrado en un negocio activo/i);

    // Should NOT insert OTP tracking record or send SMS
    expect(mockedDb.insert).not.toHaveBeenCalled();
    expect(twilioClient.sendOtpViaVerify).not.toHaveBeenCalled();
  });

  it('proceeds normally if the phone is free and binds the OTP row to the user', async () => {
    vi.clearAllMocks();
    authenticateAs('user-42');

    // Rate limit check passes
    vi.mocked(mockedDb.select).mockImplementation(
      () =>
        ({
          from: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnValue({
            then: vi.fn((cb) => cb([{ count: 0 }])),
          }),
        }) as never,
    );

    // Mock NO existing business
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue(undefined);

    const { requestOtpAction } = await import('../kybActions');
    const result = await requestOtpAction(buildOtpFormData());

    expect(result).toEqual({ success: true, message: 'Código OTP enviado via WhatsApp' });

    // Should insert OTP tracking record bound to the authenticated user and send SMS
    expect(mockedDb.insert).toHaveBeenCalled();
    const insertedValues = firstInsertResult().value.values.mock.calls[0][0];
    expect(insertedValues).toMatchObject({
      identifier: '999888777',
      userId: 'user-42',
    });
    expect(twilioClient.sendOtpViaVerify).toHaveBeenCalledWith('+51999888777');
  });
});

// ── verifyIdentityAction ──────────────────────────────────────────────────────

describe('verifyIdentityAction', () => {
  function buildIdentityFormData(documentNumber = '20123456789') {
    const formData = new FormData();
    formData.append('documentNumber', documentNumber);
    return formData;
  }

  it('rejects unauthenticated requests without calling JSON.pe', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData());

    expect(result).toEqual({
      error: 'No autorizado. Iniciá sesión para verificar tu identidad.',
    });
    expect(factilizaClient.getRucInfo).not.toHaveBeenCalled();
    expect(factilizaClient.getRucRepresentatives).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('persists server-side identity evidence bound to the authenticated user', async () => {
    vi.clearAllMocks();
    authenticateAs('user-7');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      undefined as never,
    );

    vi.mocked(factilizaClient.getRucInfo).mockResolvedValue({
      ruc: '20123456789',
      nombre_o_razon_social: 'ACME CORPORACION S.A.C.',
      estado: 'ACTIVO',
      condicion: 'HABIDO',
      direccion: 'AV. SIEMPRE VIVA 123',
      departamento: 'LIMA',
      provincia: 'LIMA',
      distrito: 'MIRAFLORES',
    } as never);
    vi.mocked(factilizaClient.getRucRepresentatives).mockResolvedValue([
      { nombre: 'JUAN PEREZ GARCIA' },
    ] as never);

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData());

    expect(result).toMatchObject({ success: true });
    expect(mockedDb.insert).toHaveBeenCalled();

    const insertedValues = firstInsertResult().value.values.mock.calls[0][0];
    expect(insertedValues).toMatchObject({
      userId: 'user-7',
      taxId: '20123456789',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
    });
    expect(insertedValues.evidence).toMatchObject({
      userId: 'user-7',
      taxId: '20123456789',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
    });

    const conflictCall = firstInsertResult().value.values.mock.results[0].value.onConflictDoUpdate;
    expect(conflictCall).toHaveBeenCalled();
  });

  it('rejects RUCs that are not ACTIVO/HABIDO without persisting evidence', async () => {
    vi.clearAllMocks();
    authenticateAs('user-8');

    vi.mocked(factilizaClient.getRucInfo).mockResolvedValue({
      ruc: '20123456789',
      nombre_o_razon_social: 'INACTIVE CORP',
      estado: 'BAJA',
      condicion: 'NO HABIDO',
    } as never);

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData());

    expect(result).toHaveProperty('error');
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('blocks identity verification when the per-user shared limit is exceeded (no JSON.pe call)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-11');
    mockCheckRateLimitFailClosed.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetInMs: 60_000,
      unavailable: false,
    });

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData());

    expect(result).toEqual({
      error: 'Demasiadas solicitudes de verificación de identidad. Intenta de nuevo más tarde.',
    });
    expect(mockCheckRateLimitFailClosed.mock.calls[0][0]).toBe('kyb-identity:user:user-11');
    expect(factilizaClient.getRucInfo).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('blocks identity verification when the per-RUC shared limit is exceeded', async () => {
    vi.clearAllMocks();
    authenticateAs('user-12');
    mockCheckRateLimitFailClosed
      .mockResolvedValueOnce({ allowed: true, remaining: 9, resetInMs: 60_000, unavailable: false })
      .mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        resetInMs: 60_000,
        unavailable: false,
      });

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData('20123456789'));

    expect(result).toEqual({
      error: 'Demasiadas solicitudes de verificación de identidad. Intenta de nuevo más tarde.',
    });
    expect(mockCheckRateLimitFailClosed.mock.calls[1][0]).toBe('kyb-identity:doc:20123456789');
    expect(factilizaClient.getRucInfo).not.toHaveBeenCalled();
  });

  it('fails closed when the shared limit store is unavailable (PostgreSQL down)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-13');
    mockCheckRateLimitFailClosed.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 900_000,
      unavailable: true,
    });

    const { verifyIdentityAction } = await import('../kybActions');
    const result = await verifyIdentityAction(buildIdentityFormData());

    expect(result).toEqual({
      error: 'Servicio de verificación no disponible. Intenta nuevamente en unos minutos.',
    });
    expect(factilizaClient.getRucInfo).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });
});

// ── verifyPersonalIdentityAction ─────────────────────────────────────────────

describe('verifyPersonalIdentityAction', () => {
  function buildPersonalFormData(
    dni = '12345678',
    fullName = 'JUAN PEREZ GARCIA',
    taxId = '10123456789',
  ) {
    const formData = new FormData();
    formData.append('taxId', taxId);
    formData.append('dni', dni);
    formData.append('fullName', fullName);
    return formData;
  }

  function mockIdentityRow(overrides: Record<string, unknown> = {}) {
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-1',
      userId: 'user-21',
      taxId: '10123456789',
      personType: 'natural',
      razonSocial: 'JUAN PEREZ GARCIA',
      evidence: { representatives: [] },
      ...overrides,
    } as never);
  }

  function mockDniInfo(overrides: Record<string, unknown> = {}) {
    vi.mocked(factilizaClient.getDniInfo).mockResolvedValue({
      dni: '12345678',
      nombres: 'JUAN',
      apellidoPaterno: 'PEREZ',
      apellidoMaterno: 'GARCIA',
      nombreCompleto: 'JUAN PEREZ GARCIA',
      ...overrides,
    } as never);
  }

  it('rejects unauthenticated requests without calling JSON.pe or writing', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(buildPersonalFormData());

    expect(result).toEqual({
      error: 'No autorizado. Iniciá sesión para verificar tu identidad.',
    });
    expect(factilizaClient.getDniInfo).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects when the user has no prior RUC identity verification', async () => {
    vi.clearAllMocks();
    authenticateAs('user-21');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      undefined as never,
    );

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(buildPersonalFormData());

    expect(result).toEqual({
      error: 'Verificá primero el RUC del negocio antes de validar tu identidad personal.',
    });
    expect(factilizaClient.getDniInfo).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('validates the DNI via JSON.pe and persists separate personal-identity + holder authorization', async () => {
    vi.clearAllMocks();
    authenticateAs('user-21');
    mockIdentityRow();
    mockDniInfo();

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(buildPersonalFormData());

    expect(factilizaClient.getDniInfo).toHaveBeenCalledWith('12345678');
    expect(result).toMatchObject({
      success: true,
      data: {
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
        },
        authorization: { status: 'holder', basis: 'ruc_holder', matchedBy: 'name' },
      },
    });

    expect(mockedDb.update).toHaveBeenCalled();
    const setValues = firstUpdateSetValues();
    expect(setValues.evidence).toMatchObject({
      representatives: [],
      personalIdentity: {
        status: 'verified',
        dni: '12345678',
        nombreCompleto: 'JUAN PEREZ GARCIA',
      },
      authorization: { status: 'holder', basis: 'ruc_holder' },
    });
  });

  it('rejects when the entered name does not match the DNI holder', async () => {
    vi.clearAllMocks();
    authenticateAs('user-21');
    mockIdentityRow();
    mockDniInfo({ nombreCompleto: 'MARIA LOPEZ DIAZ' });

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(
      buildPersonalFormData('12345678', 'JUAN PEREZ GARCIA'),
    );

    expect(result).toEqual({
      error: 'El nombre ingresado no coincide con el nombre registrado en el DNI.',
    });
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects when JSON.pe has no information for the DNI', async () => {
    vi.clearAllMocks();
    authenticateAs('user-21');
    mockIdentityRow();
    vi.mocked(factilizaClient.getDniInfo).mockResolvedValue(null as never);

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(buildPersonalFormData());

    expect(result).toEqual({
      error: 'No se encontró información para el DNI 12345678. Verifique que el número sea válido.',
    });
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('records documentation_required when the DNI identity is not a registered representative (juridica)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-22');
    mockIdentityRow({
      userId: 'user-22',
      taxId: '20123456789',
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
      },
    });
    mockDniInfo();

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(
      buildPersonalFormData('12345678', 'JUAN PEREZ GARCIA', '20123456789'),
    );

    expect(result).toMatchObject({
      success: true,
      data: {
        personalIdentity: { status: 'verified', dni: '12345678' },
        authorization: { status: 'documentation_required', basis: 'none' },
      },
    });
    const setValues = firstUpdateSetValues();
    expect(setValues.evidence.representatives).toEqual([
      { nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' },
    ]);
    expect(setValues.evidence.authorization.status).toBe('documentation_required');
  });

  it('matches a registered representative by document number (juridica)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-22');
    mockIdentityRow({
      userId: 'user-22',
      taxId: '20123456789',
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'REPRESENTANTE REGISTRADO', numero_de_documento: '12345678' }],
      },
    });
    mockDniInfo();

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(
      buildPersonalFormData('12345678', 'JUAN PEREZ GARCIA', '20123456789'),
    );

    expect(result).toMatchObject({
      success: true,
      data: {
        authorization: {
          status: 'representative',
          basis: 'registered_representative',
          matchedBy: 'document',
        },
      },
    });
  });

  it('fails closed when the shared rate-limit store is unavailable (no JSON.pe call)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-23');
    mockCheckRateLimitFailClosed.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 60_000,
      unavailable: true,
    });

    const { verifyPersonalIdentityAction } = await import('../kybActions');
    const result = await verifyPersonalIdentityAction(buildPersonalFormData());

    expect(result).toEqual({
      error: 'Servicio de verificación no disponible. Intenta nuevamente en unos minutos.',
    });
    expect(factilizaClient.getDniInfo).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });
});

// ── verifyOtpAction ───────────────────────────────────────────────────────────

describe('verifyOtpAction', () => {
  function buildVerifyFormData(identifier = '999888777', code = '123456') {
    const formData = new FormData();
    formData.append('identifier', identifier);
    formData.append('code', code);
    formData.append('countryPrefix', '+51');
    return formData;
  }

  it('rejects unauthenticated requests without calling Twilio', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { verifyOtpAction } = await import('../kybActions');
    const result = await verifyOtpAction(buildVerifyFormData());

    expect(result).toEqual({
      error: 'No autorizado. Iniciá sesión para verificar el código.',
    });
    expect(twilioClient.checkOtpViaVerify).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('binds the verified OTP to the authenticated user', async () => {
    vi.clearAllMocks();
    vi.mocked(mockedDb.select).mockImplementation(defaultSelectImplementation());
    authenticateAs('user-9');

    vi.mocked(twilioClient.checkOtpViaVerify).mockResolvedValue({ valid: true } as never);

    const { verifyOtpAction } = await import('../kybActions');
    const result = await verifyOtpAction(buildVerifyFormData());

    expect(result).toEqual({ success: true, message: 'Código verificado exitosamente' });
    expect(twilioClient.checkOtpViaVerify).toHaveBeenCalledWith('+51999888777', '123456');
    expect(mockedDb.update).toHaveBeenCalled();
    expect(mockedDb.insert).toHaveBeenCalled();
    const insertedValues = firstInsertResult().value.values.mock.calls[0][0];
    expect(insertedValues).toMatchObject({
      identifier: '999888777',
      userId: 'user-9',
      verified: true,
    });
  });

  it('blocks repeated OTP attempts when the per-phone shared limit is exceeded (no Twilio call)', async () => {
    vi.clearAllMocks();
    authenticateAs('user-15');
    mockCheckRateLimitFailClosed.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetInMs: 15 * 60 * 1000,
      unavailable: false,
    });

    const { verifyOtpAction } = await import('../kybActions');
    const result = await verifyOtpAction(buildVerifyFormData('999888777', '123456'));

    expect(result).toEqual({
      error: 'Demasiados intentos de verificación. Solicita un nuevo código o intenta más tarde.',
    });
    expect(mockCheckRateLimitFailClosed.mock.calls[0][0]).toBe('kyb-otp-verify:phone:999888777');
    expect(twilioClient.checkOtpViaVerify).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('blocks repeated OTP attempts when the per-user shared limit is exceeded', async () => {
    vi.clearAllMocks();
    authenticateAs('user-16');
    mockCheckRateLimitFailClosed
      .mockResolvedValueOnce({ allowed: true, remaining: 4, resetInMs: 60_000, unavailable: false })
      .mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        resetInMs: 60_000,
        unavailable: false,
      });

    const { verifyOtpAction } = await import('../kybActions');
    const result = await verifyOtpAction(buildVerifyFormData());

    expect(result).toEqual({
      error: 'Demasiados intentos de verificación. Solicita un nuevo código o intenta más tarde.',
    });
    expect(mockCheckRateLimitFailClosed.mock.calls[1][0]).toBe('kyb-otp-verify:user:user-16');
    expect(twilioClient.checkOtpViaVerify).not.toHaveBeenCalled();
  });

  it('fails closed when the shared limit store is unavailable during OTP verification', async () => {
    vi.clearAllMocks();
    authenticateAs('user-17');
    mockCheckRateLimitFailClosed.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 15 * 60 * 1000,
      unavailable: true,
    });

    const { verifyOtpAction } = await import('../kybActions');
    const result = await verifyOtpAction(buildVerifyFormData());

    expect(result).toEqual({
      error: 'Servicio de verificación no disponible. Intenta nuevamente en unos minutos.',
    });
    expect(twilioClient.checkOtpViaVerify).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });
});

// ── uploadAuthorizationDocumentAction ─────────────────────────────────────────

describe('uploadAuthorizationDocumentAction', () => {
  function buildUploadFormData(file?: File, taxId = '20123456789') {
    const formData = new FormData();
    formData.append('taxId', taxId);
    if (file) formData.append('file', file);
    return formData;
  }

  function buildDocRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 'kyb-doc-1',
      userId: 'user-30',
      taxId: '20123456789',
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: new Date().toISOString(),
        },
        authorization: { status: 'documentation_required', basis: 'none' },
      },
      ...overrides,
    } as never;
  }

  it('rejects unauthenticated requests without uploading or writing', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { uploadAuthorizationDocumentAction } = await import('../kybActions');
    const result = await uploadAuthorizationDocumentAction(
      buildUploadFormData(new File(['%PDF'], 'poder.pdf', { type: 'application/pdf' })),
    );

    expect(result).toEqual({
      error: 'No autorizado. Iniciá sesión para enviar la documentación.',
    });
    expect(mockAdminUpload).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects unsupported file formats before touching storage or the DB', async () => {
    vi.clearAllMocks();
    authenticateAs('user-30');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(buildDocRow());

    const { uploadAuthorizationDocumentAction } = await import('../kybActions');
    const result = await uploadAuthorizationDocumentAction(
      buildUploadFormData(new File(['hola'], 'cartita.txt', { type: 'text/plain' })),
    );

    expect(result).toEqual({ error: 'Formato no admitido. Usá PDF, PNG, JPG o WebP.' });
    expect(mockAdminUpload).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects when identity already matches the holder and documentation is not required', async () => {
    vi.clearAllMocks();
    authenticateAs('user-31');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildDocRow({
        userId: 'user-31',
        personType: 'natural',
        taxId: '10123456789',
        razonSocial: 'JUAN PEREZ GARCIA',
        evidence: {
          representatives: [],
          personalIdentity: {
            status: 'verified',
            dni: '12345678',
            nombreCompleto: 'JUAN PEREZ GARCIA',
            verifiedAt: new Date().toISOString(),
          },
        },
      }),
    );

    const { uploadAuthorizationDocumentAction } = await import('../kybActions');
    const result = await uploadAuthorizationDocumentAction(
      buildUploadFormData(
        new File(['%PDF'], 'poder.pdf', { type: 'application/pdf' }),
        '10123456789',
      ),
    );

    expect(result).toEqual({
      error:
        'Tu identidad ya está autorizada para este RUC; no se requiere documentación adicional.',
    });
    expect(mockAdminUpload).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('stores a pending submission bound to the verified DNI and never authorizes by itself', async () => {
    vi.clearAllMocks();
    authenticateAs('user-30');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(buildDocRow());

    const { uploadAuthorizationDocumentAction } = await import('../kybActions');
    const result = await uploadAuthorizationDocumentAction(
      buildUploadFormData(new File(['%PDF'], 'poder.pdf', { type: 'application/pdf' })),
    );

    expect(mockAdminUpload).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      success: true,
      data: {
        documentedAuthorization: {
          status: 'submitted',
          dni: '12345678',
          reviewedAt: null,
          reviewedBy: null,
        },
        authorization: { status: 'documentation_required', basis: 'none' },
      },
    });
    const setValues = firstUpdateSetValues();
    expect(setValues.evidence.documentedAuthorization.status).toBe('submitted');
    expect(setValues.evidence.documentedAuthorization.dni).toBe('12345678');
    expect(setValues.evidence.authorization.status).toBe('documentation_required');
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('fails closed when the shared limit store is unavailable', async () => {
    vi.clearAllMocks();
    authenticateAs('user-30');
    mockCheckRateLimitFailClosed.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetInMs: 60_000,
      unavailable: true,
    });

    const { uploadAuthorizationDocumentAction } = await import('../kybActions');
    const result = await uploadAuthorizationDocumentAction(
      buildUploadFormData(new File(['%PDF'], 'poder.pdf', { type: 'application/pdf' })),
    );

    expect(result).toEqual({
      error: 'Servicio de verificación no disponible. Intenta nuevamente en unos minutos.',
    });
    expect(mockAdminUpload).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });
});

// ── reviewAuthorizationDocumentAction ─────────────────────────────────────────

describe('reviewAuthorizationDocumentAction', () => {
  const submittedAt = new Date().toISOString();
  const VERIFICATION_ID = '11111111-1111-4111-8111-111111111111';

  function buildPendingRow(overrides: Record<string, unknown> = {}) {
    return {
      id: VERIFICATION_ID,
      userId: 'user-30',
      taxId: '20123456789',
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: submittedAt,
        },
        documentedAuthorization: {
          status: 'submitted',
          path: 'authorizations/user-30/20123456789/poder.pdf',
          dni: '12345678',
          submittedAt,
          reviewedAt: null,
          reviewedBy: null,
        },
        authorization: { status: 'documentation_required', basis: 'none' },
      },
      ...overrides,
    } as never;
  }

  function buildReviewFormData(
    decision: 'approved' | 'rejected',
    verificationId = VERIFICATION_ID,
  ) {
    const formData = new FormData();
    formData.append('verificationId', verificationId);
    formData.append('decision', decision);
    return formData;
  }

  it('rejects unauthenticated requests without writing', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('approved'));

    expect(result).toEqual({ error: 'No autorizado.' });
    expect(mockedDb.query.kybIdentityVerifications.findFirst).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects authenticated non-admin users', async () => {
    vi.clearAllMocks();
    authenticateAs('user-other');
    mockEnv.platformAdminIds = ['admin-1'];

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('approved'));

    expect(result).toEqual({
      error: 'No autorizado para revisar documentación de autorización.',
    });
    expect(mockedDb.query.kybIdentityVerifications.findFirst).not.toHaveBeenCalled();
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('rejects when there is no pending submission', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildPendingRow({
        evidence: {
          personalIdentity: {
            status: 'verified',
            dni: '12345678',
            nombreCompleto: 'JUAN PEREZ GARCIA',
            verifiedAt: submittedAt,
          },
          documentedAuthorization: {
            status: 'approved',
            path: 'authorizations/user-30/20123456789/poder.pdf',
            dni: '12345678',
            submittedAt,
            reviewedAt: submittedAt,
            reviewedBy: 'admin-1',
          },
        },
      }),
    );

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('approved'));

    expect(result).toEqual({
      error: 'No hay documentación pendiente de revisión para esta verificación.',
    });
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('approves a pending document only when it is bound to the current verified DNI', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildPendingRow(),
    );

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('approved'));

    expect(result).toMatchObject({
      success: true,
      data: {
        documentedAuthorization: {
          status: 'approved',
          reviewedBy: 'admin-1',
        },
        authorization: {
          status: 'representative',
          basis: 'documented_power',
          documentationPath: 'authorizations/user-30/20123456789/poder.pdf',
        },
      },
    });
    const setValues = firstUpdateSetValues();
    expect(setValues.evidence.documentedAuthorization.reviewedBy).toBe('admin-1');
    expect(setValues.evidence.authorization.basis).toBe('documented_power');
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('rejects approval when the verified personal DNI changed since submission', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildPendingRow({
        evidence: {
          representatives: [],
          personalIdentity: {
            status: 'verified',
            dni: '99999999',
            nombreCompleto: 'OTRA PERSONA',
            verifiedAt: submittedAt,
          },
          documentedAuthorization: {
            status: 'submitted',
            path: 'authorizations/user-30/20123456789/poder.pdf',
            dni: '12345678',
            submittedAt,
            reviewedAt: null,
            reviewedBy: null,
          },
        },
      }),
    );

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('approved'));

    expect(result).toEqual({
      error:
        'La identidad personal cambió desde el envío; se requiere un nuevo envío de documentación.',
    });
    expect(mockedDb.update).not.toHaveBeenCalled();
  });

  it('records a rejection and keeps documentation_required', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildPendingRow(),
    );

    const { reviewAuthorizationDocumentAction } = await import('../kybActions');
    const result = await reviewAuthorizationDocumentAction(buildReviewFormData('rejected'));

    expect(result).toMatchObject({
      success: true,
      data: {
        documentedAuthorization: { status: 'rejected', reviewedBy: 'admin-1' },
        authorization: { status: 'documentation_required', basis: 'none' },
      },
    });
    const setValues = firstUpdateSetValues();
    expect(setValues.evidence.documentedAuthorization.status).toBe('rejected');
    expect(setValues.evidence.authorization.status).toBe('documentation_required');
  });
});

// ── getAuthorizationDocumentUrlAction ─────────────────────────────────────────

describe('getAuthorizationDocumentUrlAction', () => {
  const VERIFICATION_ID = '22222222-2222-4222-8222-222222222222';
  const DOCUMENT_PATH = 'authorizations/user-30/20123456789/poder.pdf';

  function buildUrlFormData(verificationId = VERIFICATION_ID) {
    const formData = new FormData();
    formData.append('verificationId', verificationId);
    return formData;
  }

  function buildDocumentRow(path = DOCUMENT_PATH) {
    return {
      id: VERIFICATION_ID,
      userId: 'user-30',
      taxId: '20123456789',
      personType: 'juridica',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        documentedAuthorization: {
          status: 'submitted',
          path,
          dni: '12345678',
          submittedAt: new Date().toISOString(),
          reviewedAt: null,
          reviewedBy: null,
        },
      },
    };
  }

  it('rejects unauthenticated requests without reading the row or signing', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({ error: 'No autorizado.' });
    expect(mockedDb.query.kybIdentityVerifications.findFirst).not.toHaveBeenCalled();
    expect(mockAdminCreateSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects authenticated non-admin users', async () => {
    vi.clearAllMocks();
    authenticateAs('user-other');
    mockEnv.platformAdminIds = ['admin-1'];

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({
      error: 'No autorizado para revisar documentación de autorización.',
    });
    expect(mockedDb.query.kybIdentityVerifications.findFirst).not.toHaveBeenCalled();
    expect(mockAdminCreateSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects when the verification has no stored document path', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(undefined);

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({
      error: 'No se encontró documentación válida para esta verificación.',
    });
    expect(mockAdminCreateSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects a stored path outside the authorizations prefix', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildDocumentRow('../other-bucket/file.pdf') as never,
    );

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({
      error: 'No se encontró documentación válida para esta verificación.',
    });
    expect(mockAdminCreateSignedUrl).not.toHaveBeenCalled();
  });

  it('returns a short-lived signed URL for a platform admin', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildDocumentRow() as never,
    );

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({
      success: true,
      data: { url: SIGNED_DOCUMENT_URL, expiresInSeconds: 60 },
    });
    expect(mockAdminCreateSignedUrl).toHaveBeenCalledWith(DOCUMENT_PATH, 60);
  });

  it('returns an error when signing fails', async () => {
    vi.clearAllMocks();
    authenticateAs('admin-1');
    mockEnv.platformAdminIds = ['admin-1'];
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
      buildDocumentRow() as never,
    );
    mockAdminCreateSignedUrl.mockResolvedValue({
      data: null,
      error: { message: 'storage unavailable' },
    });

    const { getAuthorizationDocumentUrlAction } = await import('../kybActions');
    const result = await getAuthorizationDocumentUrlAction(buildUrlFormData());

    expect(result).toEqual({
      error: 'No se pudo generar el enlace del documento. Intenta nuevamente.',
    });
  });
});
