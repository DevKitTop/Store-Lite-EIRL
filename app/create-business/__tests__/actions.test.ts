import { beforeEach, describe, expect, it, vi } from 'vitest';

interface LooseRecord {
  [key: string]: LooseRecord;
}

interface InsertMockResult {
  value: {
    values: {
      mock: {
        calls: [Record<string, unknown>][];
      };
    };
  };
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockCheckRateLimitFailClosed = vi.fn();

vi.mock('@/lib/rateLimit', () => ({
  checkRateLimitFailClosed: (...args: unknown[]) => mockCheckRateLimitFailClosed(...args),
}));

beforeEach(() => {
  mockCheckRateLimitFailClosed.mockReset();
  mockCheckRateLimitFailClosed.mockResolvedValue({
    allowed: true,
    remaining: 19,
    resetInMs: 60_000,
    unavailable: false,
  });
});

const mockDb = {
  query: {
    profiles: {
      findFirst: vi.fn(),
    },
    businesses: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    kybIdentityVerifications: {
      findFirst: vi.fn(),
    },
    verificationOtps: {
      findFirst: vi.fn(),
    },
  },
  insert: vi.fn(() => ({
    values: vi.fn(() => ({
      returning: vi.fn().mockResolvedValue([{ id: 'mock-business-id' }]),
    })),
  })),
  update: vi.fn(() => ({
    set: vi.fn(() => ({
      where: vi.fn().mockResolvedValue(undefined),
    })),
  })),
  transaction: vi.fn(async (cb) => cb(mockDb)),
};

vi.mock('@/core/database/client', () => ({
  db: mockDb,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    get: vi.fn(() => undefined),
  })),
}));

const mockGetUser = vi.fn();
vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

vi.mock('@/config/env', () => ({
  env: {
    supabaseUrl: 'https://mock.supabase.co',
    supabaseAnonKey: 'mock-anon-key',
    supabaseServiceRoleKey: 'mock-service-role-key',
  },
}));

vi.mock('@/core/storefront', () => ({
  createDefaultStorefrontLayout: vi.fn(() => ({})),
  createDefaultStorefrontTheme: vi.fn(() => ({})),
  mergeStorefrontLayoutIntoPreferences: vi.fn((prefs, _layout) => prefs),
  mergeStorefrontThemeIntoPreferences: vi.fn((prefs, _theme) => prefs),
  normalizeStorefrontTheme: vi.fn((theme) => theme),
}));

vi.mock('@/core/business/slug', () => ({
  generateAvailableBusinessSlug: vi.fn((fn) => fn()),
}));

vi.mock('@/shared/utils/slugify', () => ({
  generateBusinessSlug: vi.fn(() => 'test-business'),
}));

const { db } = await import('@/core/database/client');
const mockedDb = vi.mocked(db);

function buildValidFormData(): FormData {
  const fd = new FormData();
  fd.set('commercialName', 'Test Business Store');
  fd.set('personType', 'natural');
  fd.set('country', 'PE');
  fd.set('taxId', '12345678901');
  fd.set('sector', 'general');
  fd.set('description', 'A test business for e-commerce operations.');
  fd.set('city', 'Lima');
  fd.set('departamento', 'Lima');
  fd.set('provincia', 'Lima');
  fd.set('distrito', 'Miraflores');
  fd.set('address', 'Av. Principal 123');
  fd.set('phone', '+51999888777');
  fd.set('email', 'test@example.com');
  fd.set('legalRepName', 'Test Legal Representative');
  fd.set('legalRepRole', 'Owner');
  fd.set('legalRepPhone', '+51999888777');
  fd.set('legalRepEmail', 'rep@example.com');
  fd.set('storefrontTheme', '{}');
  return fd;
}

function resetVerificationQueries() {
  vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue(
    undefined as never,
  );
  vi.mocked(mockedDb.query.verificationOtps.findFirst).mockResolvedValue(undefined as never);
}

function insertedBusinessValues(): Record<string, unknown> {
  const firstInsert = mockedDb.insert.mock.results[0] as unknown as InsertMockResult;
  return firstInsert.value.values.mock.calls[0][0];
}

function giveFullServerProof() {
  vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
    id: 'kyb-1',
    userId: 'user-123',
    taxId: '12345678901',
    personType: 'natural',
    rucStatus: 'ACTIVO',
    rucCondition: 'HABIDO',
    razonSocial: 'Test Legal Representative',
    evidence: {
      representatives: [],
      personalIdentity: {
        status: 'verified',
        dni: '12345678',
        nombreCompleto: 'Test Legal Representative',
        verifiedAt: new Date().toISOString(),
      },
    },
    verifiedAt: new Date(),
  } as never);
  vi.mocked(mockedDb.query.verificationOtps.findFirst).mockResolvedValue({
    id: 'otp-1',
    identifier: '999888777',
    userId: 'user-123',
    verified: true,
    verifiedAt: new Date(),
  } as never);
}

function setupOwner(userId: string, email = 'test@example.com') {
  mockGetUser.mockResolvedValue({
    data: { user: { id: userId, email, user_metadata: {} } },
    error: null,
  });
  vi.mocked(mockedDb.query.profiles.findFirst).mockResolvedValue({
    id: userId,
    email,
    fullName: 'Test User',
    avatarUrl: null,
    address: null,
    phone: null,
    providerId: null,
    age: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as never);
  vi.mocked(mockedDb.query.businesses.findMany).mockResolvedValue([]);
  vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue(undefined);
  resetVerificationQueries();
}

describe('createBusinessAction', () => {
  it('inserts a lite subscription after business creation', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');

    const formData = buildValidFormData();

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    // Assert — action succeeds
    expect(result).toEqual({ success: true, slug: 'test-business' });

    // Assert — db.insert was called 3 times:
    // 1: businesses, 2: businessSettings, 3: businessSubscriptions
    expect(mockedDb.insert).toHaveBeenCalledTimes(3);
  });

  it('insert happens inside try/catch — errors are caught', async () => {
    vi.clearAllMocks();
    setupOwner('user-456', 'test@example.com');

    const formData = buildValidFormData();

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    // The action wraps everything in a try/catch — never throws
    expect(typeof result).toBe('object');
    expect('success' in result || 'error' in result).toBe(true);
  });

  it('rejects unauthenticated requests without writing a business', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ error: 'Unauthorized' });
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('verifies businessSubscriptions schema export exists', async () => {
    const schema = await import('@/core/database/schema');
    expect(schema.businessSubscriptions).toBeDefined();
  });
});

// ── checkTaxIdExistsAction ────────────────────────────────────────────────────

describe('checkTaxIdExistsAction', () => {
  it('returns checked exists=true when the taxId is already in the DB (authenticated)', async () => {
    vi.clearAllMocks();
    setupOwner('user-1', 'owner@example.com');
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue({
      id: 'existing-business-id',
    } as never);

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({ status: 'checked', exists: true });
  });

  it('returns checked exists=false when the taxId is not registered', async () => {
    vi.clearAllMocks();
    setupOwner('user-2', 'owner@example.com');
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue(undefined);

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('10987654321');

    expect(result).toEqual({ status: 'checked', exists: false });
  });

  it('returns explicit unavailable (not exists:false) without hitting the DB when unauthenticated', async () => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'unauthenticated',
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
  });

  it('returns explicit unavailable (not exists:false) for an empty string without hitting the DB', async () => {
    vi.clearAllMocks();

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'invalid_tax_id',
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed with rate_limited without hitting the DB when the shared limit is exceeded', async () => {
    vi.clearAllMocks();
    setupOwner('user-3', 'owner@example.com');
    mockCheckRateLimitFailClosed.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetInMs: 60_000,
      unavailable: false,
    });

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'rate_limited',
    });
    expect(mockCheckRateLimitFailClosed).toHaveBeenCalledWith('kyb-taxid:user-3', {
      windowMs: 60_000,
      maxRequests: 20,
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed with store_unavailable without hitting the DB when the shared limit store is unavailable', async () => {
    vi.clearAllMocks();
    setupOwner('user-4', 'owner@example.com');
    mockCheckRateLimitFailClosed.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetInMs: 60_000,
      unavailable: true,
    });

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'store_unavailable',
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
  });

  it('returns explicit store_unavailable (never exists:false) when PostgreSQL fails', async () => {
    vi.clearAllMocks();
    setupOwner('user-5', 'owner@example.com');
    vi.mocked(mockedDb.query.businesses.findFirst).mockRejectedValue(
      new Error('connection terminated'),
    );

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'store_unavailable',
    });
  });

  it('returns explicit store_unavailable (never exists:false) when the rate-limit store throws', async () => {
    vi.clearAllMocks();
    setupOwner('user-6', 'owner@example.com');
    mockCheckRateLimitFailClosed.mockRejectedValueOnce(new Error('rate limit store down'));

    const { checkTaxIdExistsAction } = await import('../actions');
    const result = await checkTaxIdExistsAction('20123456789');

    expect(result).toEqual({
      status: 'unavailable',
      exists: null,
      reason: 'store_unavailable',
    });
    expect(mockedDb.query.businesses.findFirst).not.toHaveBeenCalled();
  });
});

// ── createBusinessAction — duplicate RUC guard ────────────────────────────────

describe('createBusinessAction — duplicate RUC guard', () => {
  function setupAuthenticatedUser() {
    setupOwner('user-789', 'owner@example.com');
  }

  it('returns an error when the RUC is already registered', async () => {
    vi.clearAllMocks();
    setupAuthenticatedUser();

    // findFirst returns an existing business for this taxId
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue({
      id: 'already-registered-id',
    } as never);

    const formData = buildValidFormData();
    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toMatch(/RUC ya está registrado/i);
    // DB insert must NOT have been called
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('proceeds normally when the RUC is not yet registered', async () => {
    vi.clearAllMocks();
    setupAuthenticatedUser();

    // findFirst returns undefined → RUC is free
    vi.mocked(mockedDb.query.businesses.findFirst).mockResolvedValue(undefined);

    const formData = buildValidFormData();
    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
  });

  it('rejects when the WhatsApp number already belongs to another business', async () => {
    vi.clearAllMocks();
    setupAuthenticatedUser();
    // 1st findFirst = duplicate RUC check (free); 2nd = duplicate phone check (taken)
    vi.mocked(mockedDb.query.businesses.findFirst)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ id: 'phone-owner-id' } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({
      error: 'Este número de WhatsApp ya está registrado en otro negocio.',
    });
    expect(mockedDb.insert).not.toHaveBeenCalled();
  });

  it('returns the duplicate RUC error when a concurrent creation hits the unique index', async () => {
    vi.clearAllMocks();
    setupAuthenticatedUser();
    const uniqueViolation = Object.assign(
      new Error('duplicate key value violates unique constraint'),
      { code: '23505', constraint_name: 'businesses_tax_id_normalized_uidx' },
    );
    vi.mocked(mockedDb.insert).mockReturnValueOnce({
      values: vi.fn(() => ({
        returning: vi.fn().mockRejectedValue(uniqueViolation),
      })),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({
      error:
        'Este RUC ya está registrado en la plataforma. Si creés que es un error, contactá al soporte.',
    });
  });

  it('returns the duplicate phone error when a concurrent creation hits the unique index', async () => {
    vi.clearAllMocks();
    setupAuthenticatedUser();
    const uniqueViolation = Object.assign(
      new Error('duplicate key value violates unique constraint'),
      { code: '23505', constraint_name: 'businesses_whatsapp_normalized_uidx' },
    );
    vi.mocked(mockedDb.insert).mockReturnValueOnce({
      values: vi.fn(() => ({
        returning: vi.fn().mockRejectedValue(uniqueViolation),
      })),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({
      error: 'Este número de WhatsApp ya está registrado en otro negocio.',
    });
  });
});

// ── createBusinessAction — SL-02 server-side verification ────────────────────

describe('createBusinessAction — SL-02 verification gate', () => {
  it('creates the business as unverified when no server-side proof exists', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('unverified');
    expect(inserted.verificationStatus).not.toBe('verified');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.status).toBe('unverified');
    expect(data.identity).toBeNull();
    expect(data.phone).toBeNull();
  });

  it('marks the business verified only with fresh matching identity + OTP evidence', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('verified');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data).toMatchObject({
      status: 'verified',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'natural',
    });
    expect(data.identity).toMatchObject({
      verified: true,
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
    });
    expect(data.phone).toMatchObject({ verified: true, identifier: '999888777' });
    // SL-02.2: separate verification dimensions
    expect(data.commercialData).toMatchObject({ status: 'verified', fresh: true });
    expect(data.personalIdentity).toMatchObject({
      status: 'verified',
      fresh: true,
      dni: '12345678',
      nombreCompleto: 'Test Legal Representative',
    });
    expect(data.businessAuthorization).toMatchObject({
      status: 'holder',
      verified: true,
      basis: 'ruc_holder',
    });
  });

  it('does not verify when the representative does not match the RUC holder', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-1',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'natural',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'OTRA PERSONA DISTINTA',
      evidence: {
        representatives: [],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'Test Legal Representative',
          verifiedAt: new Date().toISOString(),
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).not.toBe('verified');
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.commercialData.status).toBe('verified');
    expect(data.personalIdentity.status).toBe('verified');
    expect(data.businessAuthorization).toMatchObject({
      status: 'documentation_required',
      verified: false,
    });
  });

  it('does not verify when personal identity (DNI) proof is missing even with RUC + OTP', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-1',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'natural',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'Test Legal Representative',
      evidence: { representatives: [] },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.commercialData.status).toBe('verified');
    expect(data.personalIdentity.status).toBe('unverified');
    expect(data.businessAuthorization).toMatchObject({
      status: 'unverified',
      verified: false,
    });
  });

  it('does not verify when the personal DNI proof is stale', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-1',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'natural',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'Test Legal Representative',
      evidence: {
        representatives: [],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'Test Legal Representative',
          verifiedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.personalIdentity).toMatchObject({ status: 'unverified', fresh: false });
  });

  it('does not verify a persona jurídica when the DNI does not match a registered representative', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    const formData = buildValidFormData();
    formData.set('personType', 'juridica');
    formData.set('legalRepName', 'Juan Perez Garcia');

    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-pj',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'JUAN PEREZ GARCIA', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'TEST LEGAL REPRESENTATIVE',
          verifiedAt: new Date().toISOString(),
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.personalIdentity.status).toBe('verified');
    expect(data.businessAuthorization).toMatchObject({
      status: 'documentation_required',
      verified: false,
    });
  });

  it('verifies a persona jurídica when the DNI matches a registered representative', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    const formData = buildValidFormData();
    formData.set('personType', 'juridica');
    formData.set('legalRepName', 'Juan Perez Garcia');

    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-pj',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'JUAN PEREZ GARCIA', numero_de_documento: '12345678' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: new Date().toISOString(),
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('verified');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.businessAuthorization).toMatchObject({
      status: 'representative',
      verified: true,
      basis: 'registered_representative',
      matchedBy: 'document',
    });
  });

  it('does not verify a persona jurídica when documentation is submitted but not yet reviewed', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    const formData = buildValidFormData();
    formData.set('personType', 'juridica');
    formData.set('legalRepName', 'Juan Perez Garcia');

    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-pj',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: new Date().toISOString(),
        },
        documentedAuthorization: {
          status: 'submitted',
          path: 'authorizations/user-123/12345678901/poder.pdf',
          dni: '12345678',
          submittedAt: new Date().toISOString(),
          reviewedAt: null,
          reviewedBy: null,
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.businessAuthorization).toMatchObject({
      status: 'documentation_required',
      verified: false,
      documentationPath: 'authorizations/user-123/12345678901/poder.pdf',
    });
  });

  it('verifies a persona jurídica via platform-admin-approved documented authorization bound to the DNI', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    const formData = buildValidFormData();
    formData.set('personType', 'juridica');
    formData.set('legalRepName', 'Apoderado Designado');

    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-pj',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '12345678',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: new Date().toISOString(),
        },
        documentedAuthorization: {
          status: 'approved',
          path: 'authorizations/user-123/12345678901/poder.pdf',
          dni: '12345678',
          submittedAt: new Date().toISOString(),
          reviewedAt: new Date().toISOString(),
          reviewedBy: 'admin-1',
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('verified');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.businessAuthorization).toMatchObject({
      status: 'representative',
      verified: true,
      basis: 'documented_power',
      documentationPath: 'authorizations/user-123/12345678901/poder.pdf',
    });
  });

  it('does not verify with an approved document when the verified personal DNI no longer matches', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    const formData = buildValidFormData();
    formData.set('personType', 'juridica');
    formData.set('legalRepName', 'Juan Perez Garcia');

    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-pj',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'juridica',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'ACME CORPORACION S.A.C.',
      evidence: {
        representatives: [{ nombre: 'OTRO REPRESENTANTE', numero_de_documento: '87654321' }],
        personalIdentity: {
          status: 'verified',
          dni: '99999999',
          nombreCompleto: 'JUAN PEREZ GARCIA',
          verifiedAt: new Date().toISOString(),
        },
        documentedAuthorization: {
          status: 'approved',
          path: 'authorizations/user-123/12345678901/poder.pdf',
          dni: '12345678',
          submittedAt: new Date().toISOString(),
          reviewedAt: new Date().toISOString(),
          reviewedBy: 'admin-1',
        },
      },
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(formData);

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.businessAuthorization).toMatchObject({
      status: 'documentation_required',
      verified: false,
    });
  });

  it('does not verify when the verified OTP is stale', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    vi.mocked(mockedDb.query.verificationOtps.findFirst).mockResolvedValue({
      id: 'otp-1',
      identifier: '999888777',
      userId: 'user-123',
      verified: true,
      verifiedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.phone).toMatchObject({ verified: false, fresh: false });
  });

  it('does not verify when identity evidence is stale', async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    giveFullServerProof();
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-1',
      userId: 'user-123',
      taxId: '12345678901',
      personType: 'natural',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'Test Legal Representative',
      evidence: { representatives: [] },
      verifiedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('pending');
  });

  it("does not verify with another user's identity and phone evidence", async () => {
    vi.clearAllMocks();
    setupOwner('user-123');
    vi.mocked(mockedDb.query.kybIdentityVerifications.findFirst).mockResolvedValue({
      id: 'kyb-other',
      userId: 'user-other',
      taxId: '12345678901',
      personType: 'natural',
      rucStatus: 'ACTIVO',
      rucCondition: 'HABIDO',
      razonSocial: 'Test Legal Representative',
      evidence: { representatives: [] },
      verifiedAt: new Date(),
    } as never);
    vi.mocked(mockedDb.query.verificationOtps.findFirst).mockResolvedValue({
      id: 'otp-other',
      identifier: '999888777',
      userId: 'user-other',
      verified: true,
      verifiedAt: new Date(),
    } as never);

    const { createBusinessAction } = await import('../actions');
    const result = await createBusinessAction(buildValidFormData());

    expect(result).toEqual({ success: true, slug: 'test-business' });
    const inserted = insertedBusinessValues();
    expect(inserted.verificationStatus).toBe('unverified');
    const data = inserted.verificationData as unknown as LooseRecord;
    expect(data.identity.verified).toBe(false);
    expect(data.phone.verified).toBe(false);
  });
});
