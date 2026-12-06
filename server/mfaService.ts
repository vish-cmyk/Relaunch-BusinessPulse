import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';

export interface StoredRecoveryCodeHash {
  id: string;
  hash: string;
  usedAt?: string;
}

export interface UserMfaRecord {
  enabled: boolean;
  method: 'totp';
  enrolledAt?: string;
  secretEncrypted?: string;
  pendingSecretEncrypted?: string;
  pendingExpiresAt?: string;
  pendingRecoveryAuthorized?: boolean;
  lastVerifiedStep?: number;
  lastChallengeAt?: string;
  sessionGeneration?: number;
  revokedAssertionIds?: string[];
  recoveryCodeHashes?: StoredRecoveryCodeHash[];
  failedAttempts?: number[];
  updatedAt: string;
}

export interface MfaStatusSummary {
  mfaEnabled: boolean;
  pendingSetup: boolean;
  method: 'totp' | null;
  enrolledAt?: string;
  recoveryCodesRemaining: number;
  isAdmin?: boolean;
  mfaRequiredForAdmin?: boolean;
  mfaVerifiedForSession?: boolean;
  mfaSessionExpiresAt?: string;
}

export interface MfaSetupResponsePayload {
  qrCodeDataUrl: string;
  manualEntryKey: string;
  accountLabel: string;
  issuer: string;
  expiresAt: string;
}

export interface AdminMfaAssertionPayload {
  v: 1;
  uid: string;
  role: 'admin';
  authTime: number;
  gen: number;
  method: 'totp' | 'recovery';
  jti: string;
  iat: number;
  exp: number;
}

const MFA_ISSUER = 'RELAUNCH BizPulse';
const PENDING_TTL_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
export const ADMIN_MFA_ASSERTION_TTL_MS = 15 * 60 * 1000;
export const ADMIN_REAUTH_MAX_AGE_SECONDS = 10 * 60;

let cachedEphemeralKey: Buffer | null = null;

/**
 * Resolves a 32-byte AES-256-GCM encryption key for server-side TOTP secrets.
 * Uses MFA_ENCRYPTION_KEY from environment when present, or a persistent local
 * key file stored alongside DurableSaasStore data (mode 0600).
 */
export function resolveMfaEncryptionKey(explicitKeyMaterial?: string, dataDir?: string): Buffer {
  const rawEnv = (explicitKeyMaterial ?? process.env.MFA_ENCRYPTION_KEY ?? '').trim();
  if (rawEnv) {
    return crypto.createHash('sha256').update(`bizpulse-mfa:${rawEnv}`).digest();
  }

  if (dataDir) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const keyFile = path.join(dataDir, '.mfa-key');
      if (fs.existsSync(keyFile)) {
        const stored = fs.readFileSync(keyFile, 'utf8').trim();
        if (/^[0-9a-f]{64}$/i.test(stored)) {
          return Buffer.from(stored, 'hex');
        }
      }
      const generated = crypto.randomBytes(32);
      fs.writeFileSync(keyFile, generated.toString('hex'), { mode: 0o600 });
      return generated;
    } catch {
      // Fall through to process-scoped key if filesystem is read-only
    }
  }

  if (!cachedEphemeralKey) {
    const fallbackSeed =
      process.env.FIREBASE_SERVICE_ACCOUNT ||
      process.env.GEMINI_API_KEY ||
      crypto.randomBytes(32).toString('hex');
    cachedEphemeralKey = crypto
      .createHash('sha256')
      .update(`bizpulse-mfa-fallback:${fallbackSeed}`)
      .digest();
  }
  return cachedEphemeralKey;
}

/**
 * Domain-separated HMAC-SHA256 signing key for short-lived administrator MFA assertions.
 */
export function resolveMfaAssertionKey(explicitKeyMaterial?: string, dataDir?: string): Buffer {
  const explicitAssertionEnv = !explicitKeyMaterial
    ? (process.env.MFA_ASSERTION_SECRET ?? '').trim()
    : '';
  if (explicitAssertionEnv) {
    return crypto
      .createHash('sha256')
      .update(`bizpulse-admin-mfa-assertion-v1:${explicitAssertionEnv}`)
      .digest();
  }
  const baseKey = resolveMfaEncryptionKey(explicitKeyMaterial, dataDir);
  return crypto.createHmac('sha256', baseKey).update('bizpulse-admin-mfa-assertion-v1').digest();
}

export function encryptMfaSecret(plaintext: string, keyMaterial?: string, dataDir?: string): string {
  const key = resolveMfaEncryptionKey(keyMaterial, dataDir);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptMfaSecret(ciphertext: string, keyMaterial?: string, dataDir?: string): string {
  const parts = String(ciphertext || '').split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted MFA secret.');
  }
  const [ivB64, tagB64, payloadB64] = parts;
  const key = resolveMfaEncryptionKey(keyMaterial, dataDir);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payloadB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function normalizeVerificationCode(code: unknown): string {
  return String(code ?? '')
    .replace(/\s+/g, '')
    .trim();
}

export function hashRecoveryCode(code: string, keyMaterial?: string, dataDir?: string): string {
  const normalized = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const key = resolveMfaEncryptionKey(keyMaterial, dataDir);
  return crypto.createHmac('sha256', key).update(`recovery:${normalized}`).digest('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(aHex, 'hex'), Buffer.from(bHex, 'hex'));
  } catch {
    return false;
  }
}

export function generateRecoveryCodes(count = 8): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j += 1) {
      raw += alphabet[bytes[j] % alphabet.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function buildTotpInstance(accountLabel: string, base32Secret: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: MFA_ISSUER,
    label: accountLabel,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(base32Secret),
  });
}

export function buildMfaStatusSummary(
  record?: UserMfaRecord | null,
  nowMs = Date.now(),
  extras?: {
    isAdmin?: boolean;
    mfaVerifiedForSession?: boolean;
    mfaSessionExpiresAt?: string;
  }
): MfaStatusSummary {
  if (!record) {
    return {
      mfaEnabled: false,
      pendingSetup: false,
      method: null,
      recoveryCodesRemaining: 0,
      ...(typeof extras?.isAdmin === 'boolean'
        ? {
            isAdmin: extras.isAdmin,
            mfaRequiredForAdmin: extras.isAdmin,
            mfaVerifiedForSession: false,
          }
        : {}),
    };
  }
  const hasPending = Boolean(
    record.pendingSecretEncrypted &&
      record.pendingExpiresAt &&
      new Date(record.pendingExpiresAt).getTime() > nowMs
  );
  const remainingCodes = Array.isArray(record.recoveryCodeHashes)
    ? record.recoveryCodeHashes.filter((c) => !c.usedAt).length
    : 0;
  const mfaEnabled = Boolean(record.enabled && record.secretEncrypted);

  return {
    mfaEnabled,
    pendingSetup: hasPending && (!mfaEnabled || Boolean(record.pendingRecoveryAuthorized)),
    method: mfaEnabled ? 'totp' : null,
    ...(record.enrolledAt ? { enrolledAt: record.enrolledAt } : {}),
    recoveryCodesRemaining: mfaEnabled ? remainingCodes : 0,
    ...(typeof extras?.isAdmin === 'boolean'
      ? {
          isAdmin: extras.isAdmin,
          mfaRequiredForAdmin: extras.isAdmin,
          mfaVerifiedForSession: Boolean(mfaEnabled && extras.mfaVerifiedForSession),
          ...(extras.mfaVerifiedForSession && extras.mfaSessionExpiresAt
            ? { mfaSessionExpiresAt: extras.mfaSessionExpiresAt }
            : {}),
        }
      : {}),
  };
}

export async function beginTotpEnrollment(params: {
  uid: string;
  email?: string | null;
  existingRecord?: UserMfaRecord | null;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
  pendingRecoveryAuthorized?: boolean;
}): Promise<{
  nextRecord: UserMfaRecord;
  setupPayload: MfaSetupResponsePayload;
}> {
  const nowMs = params.nowMs ?? Date.now();
  const accountLabel = (params.email && params.email.trim()) || params.uid;
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = buildTotpInstance(accountLabel, secret.base32);
  const otpauthUri = totp.toString();
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 220,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  const expiresAt = new Date(nowMs + PENDING_TTL_MS).toISOString();
  const encryptedPending = encryptMfaSecret(secret.base32, params.keyMaterial, params.dataDir);
  const nowIso = new Date(nowMs).toISOString();

  const nextRecord: UserMfaRecord = {
    enabled: Boolean(params.existingRecord?.enabled),
    method: 'totp',
    ...(params.existingRecord?.enrolledAt ? { enrolledAt: params.existingRecord.enrolledAt } : {}),
    ...(params.existingRecord?.secretEncrypted
      ? { secretEncrypted: params.existingRecord.secretEncrypted }
      : {}),
    ...(typeof params.existingRecord?.lastVerifiedStep === 'number'
      ? { lastVerifiedStep: params.existingRecord.lastVerifiedStep }
      : {}),
    ...(params.existingRecord?.lastChallengeAt
      ? { lastChallengeAt: params.existingRecord.lastChallengeAt }
      : {}),
    ...(typeof params.existingRecord?.sessionGeneration === 'number'
      ? { sessionGeneration: params.existingRecord.sessionGeneration }
      : {}),
    ...(Array.isArray(params.existingRecord?.revokedAssertionIds)
      ? { revokedAssertionIds: params.existingRecord.revokedAssertionIds }
      : {}),
    ...(params.existingRecord?.recoveryCodeHashes
      ? { recoveryCodeHashes: params.existingRecord.recoveryCodeHashes }
      : {}),
    ...(Array.isArray(params.existingRecord?.failedAttempts)
      ? { failedAttempts: params.existingRecord.failedAttempts }
      : {}),
    pendingSecretEncrypted: encryptedPending,
    pendingExpiresAt: expiresAt,
    ...(params.pendingRecoveryAuthorized ? { pendingRecoveryAuthorized: true } : {}),
    updatedAt: nowIso,
  };

  return {
    nextRecord,
    setupPayload: {
      qrCodeDataUrl,
      manualEntryKey: secret.base32,
      accountLabel,
      issuer: MFA_ISSUER,
      expiresAt,
    },
  };
}

function pruneAndCheckRateLimit(record: UserMfaRecord, nowMs: number): { allowed: boolean; pruned: number[] } {
  const pruned = (record.failedAttempts || []).filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);
  if (pruned.length >= MAX_FAILED_ATTEMPTS) {
    return { allowed: false, pruned };
  }
  return { allowed: true, pruned };
}

export function verifyAndActivateTotp(params: {
  record: UserMfaRecord | null | undefined;
  code: string;
  accountLabel: string;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  nextRecord?: UserMfaRecord;
  recoveryCodes?: string[];
  wasRotation?: boolean;
} {
  const nowMs = params.nowMs ?? Date.now();
  const record = params.record;
  if (!record || !record.pendingSecretEncrypted || !record.pendingExpiresAt) {
    return {
      ok: false,
      errorCode: 'MFA_SETUP_NOT_STARTED',
      errorMessage: 'No active MFA setup session was found. Generate a fresh QR code to continue.',
    };
  }

  if (record.enabled && !record.pendingRecoveryAuthorized) {
    return {
      ok: false,
      errorCode: 'MFA_ALREADY_ENABLED',
      errorMessage: 'Multi-factor authentication is already active on this account.',
    };
  }

  if (new Date(record.pendingExpiresAt).getTime() <= nowMs) {
    return {
      ok: false,
      errorCode: 'MFA_SETUP_EXPIRED',
      errorMessage: 'This QR setup code has expired. Generate a new QR code and verify within 15 minutes.',
    };
  }

  const rateCheck = pruneAndCheckRateLimit(record, nowMs);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      errorCode: 'MFA_RATE_LIMITED',
      errorMessage: 'Too many invalid verification attempts. Please wait 10 minutes before trying again.',
    };
  }

  const cleanCode = normalizeVerificationCode(params.code);
  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      ok: false,
      errorCode: 'INVALID_MFA_FORMAT',
      errorMessage: 'Enter the 6-digit numeric code shown in your authenticator app.',
    };
  }

  let base32Secret: string;
  try {
    base32Secret = decryptMfaSecret(record.pendingSecretEncrypted, params.keyMaterial, params.dataDir);
  } catch {
    return {
      ok: false,
      errorCode: 'MFA_SETUP_CORRUPT',
      errorMessage: 'The pending MFA setup session could not be verified. Generate a fresh QR code and try again.',
    };
  }

  const totp = buildTotpInstance(params.accountLabel, base32Secret);
  const delta = totp.validate({ token: cleanCode, window: 1, timestamp: nowMs });

  if (delta === null) {
    return {
      ok: false,
      errorCode: 'INVALID_MFA_CODE',
      errorMessage: 'The 6-digit verification code is incorrect or expired. Check your authenticator clock and try again.',
      nextRecord: {
        ...record,
        failedAttempts: [...rateCheck.pruned, nowMs],
        updatedAt: new Date(nowMs).toISOString(),
      },
    };
  }

  const currentStep = Math.floor(nowMs / 30_000) + delta;
  if (typeof record.lastVerifiedStep === 'number' && currentStep <= record.lastVerifiedStep) {
    return {
      ok: false,
      errorCode: 'MFA_CODE_REPLAYED',
      errorMessage: 'This 6-digit code was already used. Wait for the next 30-second code in your authenticator app.',
    };
  }

  const plaintextRecoveryCodes = generateRecoveryCodes(8);
  const recoveryCodeHashes: StoredRecoveryCodeHash[] = plaintextRecoveryCodes.map((rawCode, idx) => ({
    id: `rc-${nowMs}-${idx}`,
    hash: hashRecoveryCode(rawCode, params.keyMaterial, params.dataDir),
  }));

  const nowIso = new Date(nowMs).toISOString();
  const wasRotation = Boolean(record.enabled && record.pendingRecoveryAuthorized);
  const nextGeneration = (record.sessionGeneration ?? 0) + 1;

  const nextRecord: UserMfaRecord = {
    enabled: true,
    method: 'totp',
    enrolledAt: wasRotation && record.enrolledAt ? record.enrolledAt : nowIso,
    secretEncrypted: record.pendingSecretEncrypted,
    lastVerifiedStep: currentStep,
    lastChallengeAt: nowIso,
    sessionGeneration: nextGeneration,
    recoveryCodeHashes,
    failedAttempts: [],
    updatedAt: nowIso,
  };

  return {
    ok: true,
    nextRecord,
    recoveryCodes: plaintextRecoveryCodes,
    wasRotation,
  };
}

export function verifyAdminMfaChallenge(params: {
  record: UserMfaRecord | null | undefined;
  code: string;
  accountLabel: string;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): {
  ok: boolean;
  method?: 'totp' | 'recovery';
  errorCode?: string;
  errorMessage?: string;
  nextRecord?: UserMfaRecord;
  recoveryCodesRemaining?: number;
} {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const record = params.record;

  if (!record || !record.enabled || !record.secretEncrypted) {
    return {
      ok: false,
      errorCode: 'MFA_NOT_ENROLLED',
      errorMessage: 'Administrator multi-factor authentication must be enrolled before verification.',
    };
  }

  const rateCheck = pruneAndCheckRateLimit(record, nowMs);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      errorCode: 'MFA_RATE_LIMITED',
      errorMessage: 'Too many failed verification attempts. Please wait 10 minutes before trying again.',
    };
  }

  const cleanCode = normalizeVerificationCode(params.code);
  if (!cleanCode) {
    return {
      ok: false,
      errorCode: 'MFA_CODE_REQUIRED',
      errorMessage: 'Enter a 6-digit authenticator code or an unused single-use recovery code.',
    };
  }

  if (/^\d{6}$/.test(cleanCode)) {
    let base32Secret: string;
    try {
      base32Secret = decryptMfaSecret(record.secretEncrypted, params.keyMaterial, params.dataDir);
    } catch {
      return {
        ok: false,
        errorCode: 'MFA_SECRET_UNAVAILABLE',
        errorMessage: 'Authenticator configuration could not be verified on the server. Use an identity-verified recovery procedure.',
      };
    }

    const totp = buildTotpInstance(params.accountLabel, base32Secret);
    const delta = totp.validate({ token: cleanCode, window: 1, timestamp: nowMs });
    if (delta !== null) {
      const currentStep = Math.floor(nowMs / 30_000) + delta;
      if (typeof record.lastVerifiedStep === 'number' && currentStep <= record.lastVerifiedStep) {
        return {
          ok: false,
          errorCode: 'MFA_CODE_REPLAYED',
          errorMessage: 'This 6-digit code was already used. Wait for the next 30-second code in your authenticator app.',
        };
      }
      const nextRecord: UserMfaRecord = {
        ...record,
        lastVerifiedStep: currentStep,
        lastChallengeAt: nowIso,
        sessionGeneration: record.sessionGeneration ?? 1,
        failedAttempts: [],
        updatedAt: nowIso,
      };
      const remaining = (nextRecord.recoveryCodeHashes || []).filter((c) => !c.usedAt).length;
      return {
        ok: true,
        method: 'totp',
        nextRecord,
        recoveryCodesRemaining: remaining,
      };
    }
  } else {
    const candidateHash = hashRecoveryCode(cleanCode, params.keyMaterial, params.dataDir);
    const existingHashes = Array.isArray(record.recoveryCodeHashes) ? record.recoveryCodeHashes : [];
    const matchedIdx = existingHashes.findIndex(
      (rc) => !rc.usedAt && timingSafeHexEqual(rc.hash, candidateHash)
    );
    if (matchedIdx >= 0) {
      const updatedHashes = existingHashes.map((rc, idx) =>
        idx === matchedIdx ? { ...rc, usedAt: nowIso } : rc
      );
      const nextRecord: UserMfaRecord = {
        ...record,
        recoveryCodeHashes: updatedHashes,
        lastChallengeAt: nowIso,
        sessionGeneration: record.sessionGeneration ?? 1,
        failedAttempts: [],
        updatedAt: nowIso,
      };
      const remaining = updatedHashes.filter((c) => !c.usedAt).length;
      return {
        ok: true,
        method: 'recovery',
        nextRecord,
        recoveryCodesRemaining: remaining,
      };
    }
  }

  return {
    ok: false,
    errorCode: 'INVALID_MFA_CODE',
    errorMessage: 'The verification code or recovery code is invalid, already used, or expired.',
    nextRecord: {
      ...record,
      failedAttempts: [...rateCheck.pruned, nowMs],
      updatedAt: nowIso,
    },
  };
}

export async function beginAdminMfaRecovery(params: {
  uid: string;
  email?: string | null;
  existingRecord: UserMfaRecord | null | undefined;
  recoveryCode?: string;
  allowActiveAssertion?: boolean;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): Promise<{
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  nextRecord?: UserMfaRecord;
  setupPayload?: MfaSetupResponsePayload;
}> {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const record = params.existingRecord;

  if (!record || !record.enabled || !record.secretEncrypted) {
    return {
      ok: false,
      errorCode: 'MFA_NOT_ENROLLED',
      errorMessage: 'No active MFA enrolment exists on this account. Complete initial setup instead.',
    };
  }

  const rateCheck = pruneAndCheckRateLimit(record, nowMs);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      errorCode: 'MFA_RATE_LIMITED',
      errorMessage: 'Too many failed verification attempts. Please wait 10 minutes before trying again.',
    };
  }

  let updatedRecord: UserMfaRecord = record;

  if (!params.allowActiveAssertion) {
    const cleanCode = normalizeVerificationCode(params.recoveryCode);
    if (!cleanCode) {
      return {
        ok: false,
        errorCode: 'RECOVERY_CODE_REQUIRED',
        errorMessage: 'Enter an unused single-use recovery code to verify your identity for authenticator re-enrolment.',
      };
    }

    const candidateHash = hashRecoveryCode(cleanCode, params.keyMaterial, params.dataDir);
    const existingHashes = Array.isArray(record.recoveryCodeHashes) ? record.recoveryCodeHashes : [];
    const matchedIdx = existingHashes.findIndex(
      (rc) => !rc.usedAt && timingSafeHexEqual(rc.hash, candidateHash)
    );

    if (matchedIdx < 0) {
      return {
        ok: false,
        errorCode: 'INVALID_RECOVERY_CODE',
        errorMessage: 'The recovery code is invalid or has already been used.',
        nextRecord: {
          ...record,
          failedAttempts: [...rateCheck.pruned, nowMs],
          updatedAt: nowIso,
        },
      };
    }

    updatedRecord = {
      ...record,
      recoveryCodeHashes: existingHashes.map((rc, idx) =>
        idx === matchedIdx ? { ...rc, usedAt: nowIso } : rc
      ),
      failedAttempts: [],
      sessionGeneration: (record.sessionGeneration ?? 1) + 1,
      updatedAt: nowIso,
    };
  } else {
    updatedRecord = {
      ...record,
      failedAttempts: [],
      sessionGeneration: (record.sessionGeneration ?? 1) + 1,
      updatedAt: nowIso,
    };
  }

  const { nextRecord, setupPayload } = await beginTotpEnrollment({
    uid: params.uid,
    email: params.email,
    existingRecord: updatedRecord,
    keyMaterial: params.keyMaterial,
    dataDir: params.dataDir,
    nowMs,
    pendingRecoveryAuthorized: true,
  });

  return {
    ok: true,
    nextRecord,
    setupPayload,
  };
}

export function issueAdminMfaAssertion(params: {
  uid: string;
  authTime: number;
  sessionGeneration: number;
  method: 'totp' | 'recovery';
  ttlMs?: number;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): {
  token: string;
  expiresAt: string;
  payload: AdminMfaAssertionPayload;
} {
  const nowMs = params.nowMs ?? Date.now();
  const ttlMs = Math.max(1_000, params.ttlMs ?? ADMIN_MFA_ASSERTION_TTL_MS);
  const payload: AdminMfaAssertionPayload = {
    v: 1,
    uid: params.uid,
    role: 'admin',
    authTime: Number.isFinite(params.authTime) ? Math.floor(params.authTime) : 0,
    gen: Math.max(1, Math.floor(params.sessionGeneration || 1)),
    method: params.method,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: nowMs,
    exp: nowMs + ttlMs,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingKey = resolveMfaAssertionKey(params.keyMaterial, params.dataDir);
  const sigB64 = crypto.createHmac('sha256', signingKey).update(payloadB64).digest('base64url');

  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: new Date(payload.exp).toISOString(),
    payload,
  };
}

export function verifyAdminMfaAssertion(params: {
  token?: string | null;
  expectedUid: string;
  expectedAuthTime?: number;
  currentRecord?: UserMfaRecord | null;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
  payload?: AdminMfaAssertionPayload;
} {
  const nowMs = params.nowMs ?? Date.now();
  const token = typeof params.token === 'string' ? params.token.trim() : '';

  if (!params.currentRecord || !params.currentRecord.enabled || !params.currentRecord.secretEncrypted) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ENROLLMENT_REQUIRED',
      errorMessage: 'Mandatory administrator MFA enrolment is required before accessing protected admin controls.',
    };
  }

  if (!token) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_CHALLENGE_REQUIRED',
      errorMessage: 'An authenticator MFA verification challenge is required for this administrator session.',
    };
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_INVALID',
      errorMessage: 'Administrator MFA session assertion is malformed. Please verify your authenticator code again.',
    };
  }

  const [payloadB64, providedSigB64] = parts;
  const signingKey = resolveMfaAssertionKey(params.keyMaterial, params.dataDir);
  const expectedSig = crypto.createHmac('sha256', signingKey).update(payloadB64).digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(providedSigB64, 'base64url');
  } catch {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_INVALID',
      errorMessage: 'Administrator MFA session assertion signature is invalid.',
    };
  }

  if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(providedSig, expectedSig)) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_INVALID',
      errorMessage: 'Administrator MFA session assertion could not be verified. Please re-verify MFA.',
    };
  }

  let parsed: AdminMfaAssertionPayload;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_INVALID',
      errorMessage: 'Administrator MFA session assertion payload is unreadable.',
    };
  }

  if (
    !parsed ||
    parsed.v !== 1 ||
    parsed.role !== 'admin' ||
    typeof parsed.uid !== 'string' ||
    !parsed.uid ||
    typeof parsed.jti !== 'string' ||
    !parsed.jti ||
    typeof parsed.iat !== 'number' ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.gen !== 'number'
  ) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_INVALID',
      errorMessage: 'Administrator MFA session assertion is incomplete.',
    };
  }

  if (parsed.uid !== params.expectedUid) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_UID_MISMATCH',
      errorMessage: 'Administrator MFA assertion does not match the authenticated account.',
    };
  }

  if (parsed.iat > nowMs + 60_000 || parsed.exp <= nowMs) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_EXPIRED',
      errorMessage: 'Your administrator MFA verification has expired. Please enter a fresh authenticator code.',
    };
  }

  const currentGeneration = params.currentRecord.sessionGeneration ?? 1;
  if (parsed.gen !== currentGeneration) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_REVOKED',
      errorMessage: 'This administrator MFA assertion has been superseded or revoked. Please re-verify MFA.',
    };
  }

  if (
    Array.isArray(params.currentRecord.revokedAssertionIds) &&
    params.currentRecord.revokedAssertionIds.includes(parsed.jti)
  ) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_ASSERTION_REPLAYED',
      errorMessage: 'This administrator MFA assertion has already been revoked and cannot be replayed.',
    };
  }

  if (
    typeof params.expectedAuthTime === 'number' &&
    params.expectedAuthTime > 0 &&
    parsed.authTime !== Math.floor(params.expectedAuthTime)
  ) {
    return {
      valid: false,
      errorCode: 'ADMIN_MFA_SESSION_MISMATCH',
      errorMessage: 'Your sign-in session changed. Please complete MFA verification for this session.',
    };
  }

  return {
    valid: true,
    payload: parsed,
  };
}

export function revokeAdminMfaSession(
  record: UserMfaRecord | null | undefined,
  jti?: string,
  nowMs = Date.now()
): UserMfaRecord | null {
  if (!record) return null;
  const revokedIds = Array.isArray(record.revokedAssertionIds)
    ? [...record.revokedAssertionIds]
    : [];
  if (jti && !revokedIds.includes(jti)) {
    revokedIds.push(jti);
  }
  return {
    ...record,
    sessionGeneration: (record.sessionGeneration ?? 1) + 1,
    revokedAssertionIds: revokedIds.slice(-25),
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function verifyDisableTotp(params: {
  record: UserMfaRecord | null | undefined;
  code?: string;
  accountLabel: string;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
}): {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  nextRecord?: UserMfaRecord;
} {
  const nowMs = params.nowMs ?? Date.now();
  const record = params.record;
  const nowIso = new Date(nowMs).toISOString();

  if (!record || !record.enabled || !record.secretEncrypted) {
    return {
      ok: true,
      nextRecord: {
        enabled: false,
        method: 'totp',
        failedAttempts: [],
        updatedAt: nowIso,
      },
    };
  }

  const rateCheck = pruneAndCheckRateLimit(record, nowMs);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      errorCode: 'MFA_RATE_LIMITED',
      errorMessage: 'Too many invalid verification attempts. Please wait 10 minutes before trying again.',
    };
  }

  const cleanCode = normalizeVerificationCode(params.code);
  if (!cleanCode) {
    return {
      ok: false,
      errorCode: 'MFA_CODE_REQUIRED',
      errorMessage: 'Enter a current 6-digit authenticator code or an unused recovery code to disable MFA.',
    };
  }

  if (/^\d{6}$/.test(cleanCode)) {
    const base32Secret = decryptMfaSecret(record.secretEncrypted, params.keyMaterial, params.dataDir);
    const totp = buildTotpInstance(params.accountLabel, base32Secret);
    const delta = totp.validate({ token: cleanCode, window: 1, timestamp: nowMs });
    if (delta !== null) {
      const currentStep = Math.floor(nowMs / 30_000) + delta;
      if (typeof record.lastVerifiedStep === 'number' && currentStep <= record.lastVerifiedStep) {
        return {
          ok: false,
          errorCode: 'MFA_CODE_REPLAYED',
          errorMessage: 'This 6-digit code was already used. Wait for the next 30-second code.',
        };
      }
      return {
        ok: true,
        nextRecord: {
          enabled: false,
          method: 'totp',
          failedAttempts: [],
          updatedAt: nowIso,
        },
      };
    }
  } else {
    const candidateHash = hashRecoveryCode(cleanCode, params.keyMaterial, params.dataDir);
    const matched = (record.recoveryCodeHashes || []).find(
      (rc) => !rc.usedAt && timingSafeHexEqual(rc.hash, candidateHash)
    );
    if (matched) {
      return {
        ok: true,
        nextRecord: {
          enabled: false,
          method: 'totp',
          failedAttempts: [],
          updatedAt: nowIso,
        },
      };
    }
  }

  return {
    ok: false,
    errorCode: 'INVALID_MFA_CODE',
    errorMessage: 'The verification code is invalid or expired. MFA remains active.',
    nextRecord: {
      ...record,
      failedAttempts: [...rateCheck.pruned, nowMs],
      updatedAt: nowIso,
    },
  };
}
