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
  lastVerifiedStep?: number;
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
}

export interface MfaSetupResponsePayload {
  qrCodeDataUrl: string;
  manualEntryKey: string;
  accountLabel: string;
  issuer: string;
  expiresAt: string;
}

const MFA_ISSUER = 'RELAUNCH BizPulse';
const PENDING_TTL_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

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

export function buildMfaStatusSummary(record?: UserMfaRecord | null, nowMs = Date.now()): MfaStatusSummary {
  if (!record) {
    return {
      mfaEnabled: false,
      pendingSetup: false,
      method: null,
      recoveryCodesRemaining: 0,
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

  return {
    mfaEnabled: Boolean(record.enabled && record.secretEncrypted),
    pendingSetup: !record.enabled && hasPending,
    method: record.enabled ? 'totp' : null,
    ...(record.enrolledAt ? { enrolledAt: record.enrolledAt } : {}),
    recoveryCodesRemaining: record.enabled ? remainingCodes : 0,
  };
}

export async function beginTotpEnrollment(params: {
  uid: string;
  email?: string | null;
  existingRecord?: UserMfaRecord | null;
  keyMaterial?: string;
  dataDir?: string;
  nowMs?: number;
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
    ...(params.existingRecord?.recoveryCodeHashes
      ? { recoveryCodeHashes: params.existingRecord.recoveryCodeHashes }
      : {}),
    pendingSecretEncrypted: encryptedPending,
    pendingExpiresAt: expiresAt,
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
} {
  const nowMs = params.nowMs ?? Date.now();
  const record = params.record;
  if (!record || !record.pendingSecretEncrypted || !record.pendingExpiresAt) {
    return {
      ok: false,
      errorCode: 'MFA_SETUP_NOT_STARTED',
      errorMessage: 'No active MFA setup session was found. Toggle MFA on to generate a fresh QR code.',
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

  const base32Secret = decryptMfaSecret(record.pendingSecretEncrypted, params.keyMaterial, params.dataDir);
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
  const nextRecord: UserMfaRecord = {
    enabled: true,
    method: 'totp',
    enrolledAt: nowIso,
    secretEncrypted: record.pendingSecretEncrypted,
    lastVerifiedStep: currentStep,
    recoveryCodeHashes,
    failedAttempts: [],
    updatedAt: nowIso,
  };

  return {
    ok: true,
    nextRecord,
    recoveryCodes: plaintextRecoveryCodes,
  };
}

export function verifyActiveTotp(params: {
  record: UserMfaRecord | null | undefined; code: string; accountLabel: string;
  keyMaterial?: string; dataDir?: string; nowMs?: number;
}): { ok: boolean; errorCode?: string; errorMessage?: string; nextRecord?: UserMfaRecord } {
  const nowMs = params.nowMs ?? Date.now();
  const record = params.record;
  if (!record?.enabled || !record.secretEncrypted) return { ok: false, errorCode: 'ADMIN_MFA_ENROLMENT_REQUIRED', errorMessage: 'Administrator authenticator enrolment is required.' };
  const rateCheck = pruneAndCheckRateLimit(record, nowMs);
  if (!rateCheck.allowed) return { ok: false, errorCode: 'MFA_RATE_LIMITED', errorMessage: 'Too many invalid verification attempts. Please wait 10 minutes before trying again.' };
  const cleanCode = normalizeVerificationCode(params.code);
  const nowIso = new Date(nowMs).toISOString();
  if (/^\\d{6}$/.test(cleanCode)) {
    const secret = decryptMfaSecret(record.secretEncrypted, params.keyMaterial, params.dataDir);
    const delta = buildTotpInstance(params.accountLabel, secret).validate({ token: cleanCode, window: 1, timestamp: nowMs });
    if (delta !== null) {
      const step = Math.floor(nowMs / 30000) + delta;
      if (typeof record.lastVerifiedStep === 'number' && step <= record.lastVerifiedStep) return { ok: false, errorCode: 'MFA_CODE_REPLAYED', errorMessage: 'This authenticator code has already been used. Wait for the next code.' };
      return { ok: true, nextRecord: { ...record, lastVerifiedStep: step, failedAttempts: [], updatedAt: nowIso } };
    }
  } else if (cleanCode) {
    const hash = hashRecoveryCode(cleanCode, params.keyMaterial, params.dataDir);
    const idx = (record.recoveryCodeHashes || []).findIndex((item) => !item.usedAt && item.hash === hash);
    if (idx >= 0) {
      const codes = [...(record.recoveryCodeHashes || [])];
      codes[idx] = { ...codes[idx], usedAt: nowIso };
      return { ok: true, nextRecord: { ...record, recoveryCodeHashes: codes, failedAttempts: [], updatedAt: nowIso } };
    }
  }
  return { ok: false, errorCode: 'INVALID_MFA_CODE', errorMessage: 'The authenticator or recovery code is invalid, expired, or already used.', nextRecord: { ...record, failedAttempts: [...rateCheck.pruned, nowMs], updatedAt: nowIso } };
}

export function createAdminMfaAssertion(params: { uid: string; authTime: number; keyMaterial?: string; dataDir?: string; nowMs?: number }): string {
  const nowMs = params.nowMs ?? Date.now();
  const payload = { uid: params.uid, authTime: params.authTime, issuedAt: nowMs, expiresAt: nowMs + 600000, nonce: crypto.randomBytes(16).toString('base64url') };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const key = resolveMfaEncryptionKey(params.keyMaterial, params.dataDir);
  const signature = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return encoded + '.' + signature;
}

export function verifyAdminMfaAssertion(params: { assertion: string; uid: string; authTime: number; keyMaterial?: string; dataDir?: string; nowMs?: number }): boolean {
  try {
    const parts = String(params.assertion || '').split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
    const key = resolveMfaEncryptionKey(params.keyMaterial, params.dataDir);
    const expected = crypto.createHmac('sha256', key).update(parts[0]).digest();
    const supplied = Buffer.from(parts[1], 'base64url');
    if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return false;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const nowMs = params.nowMs ?? Date.now();
    return payload.uid === params.uid && Number(payload.authTime) === params.authTime && Number.isFinite(payload.issuedAt) && Number.isFinite(payload.expiresAt) && payload.issuedAt <= nowMs + 30000 && payload.expiresAt > nowMs && payload.expiresAt - payload.issuedAt === 600000 && typeof payload.nonce === 'string' && payload.nonce.length >= 20;
  } catch { return false; }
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
      (rc) => !rc.usedAt && rc.hash === candidateHash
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
