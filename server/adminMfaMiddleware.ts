import type express from 'express';
import {
  ADMIN_REAUTH_MAX_AGE_SECONDS,
  beginAdminMfaRecovery,
  beginTotpEnrollment,
  buildMfaStatusSummary,
  issueAdminMfaAssertion,
  revokeAdminMfaSession,
  verifyAdminMfaAssertion,
  verifyAdminMfaChallenge,
  verifyAndActivateTotp,
  verifyDisableTotp,
  type AdminMfaAssertionPayload,
  type UserMfaRecord,
} from './mfaService';
import {
  isAdminPrincipal,
  isVerifiedAdminPrincipal,
  resolveAccountLifecycleStatus,
  type ServerUserAccountState,
} from './billingStore';

export interface DecodedAdminAuthToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  admin?: boolean;
  auth_time?: number;
  [key: string]: unknown;
}

export interface MfaAuthenticatedRequest extends express.Request {
  user?: DecodedAdminAuthToken;
  adminMfaAssertion?: AdminMfaAssertionPayload;
  rawBody?: Buffer;
}

export interface AdminSecurityDeps {
  verifyIdToken: (idToken: string, checkRevoked?: boolean) => Promise<DecodedAdminAuthToken>;
  hasAdminCredentials?: boolean;
  getOrInitUserState: (
    uid: string,
    email?: string,
    opts?: { displayName?: string; touchLogin?: boolean; registeredAt?: string }
  ) => ServerUserAccountState;
  loadUserMfaRecord: (uid: string) => Promise<UserMfaRecord | null>;
  saveUserMfaRecord: (
    uid: string,
    email: string | undefined,
    record: UserMfaRecord
  ) => Promise<UserMfaRecord>;
  verifyAndSaveAdminMfaChallenge?: (params: { uid: string; email?: string; code: string; accountLabel: string; nowMs: number }) => Promise<ReturnType<typeof verifyAdminMfaChallenge>>;
  beginAndSaveAdminMfaRecovery?: (params: { uid: string; email?: string; recoveryCode: string; assertionToken: string; authTime: number; nowMs: number }) => Promise<Awaited<ReturnType<typeof beginAdminMfaRecovery>>>;
  verifyAndSaveMfaSetup?: (params: { uid: string; email?: string; code: string; accountLabel: string; nowMs: number }) => Promise<ReturnType<typeof verifyAndActivateTotp>>;
  recordAdminAudit: (
    req: MfaAuthenticatedRequest,
    action: string,
    details: string,
    targetUid?: string,
    targetEmail?: string
  ) => Promise<unknown>;
  dataDir?: string;
  keyMaterial?: string;
  nowMs?: () => number;
}

export function extractAdminMfaAssertionHeader(req: express.Request): string {
  const raw = req.headers['x-admin-mfa-assertion'];
  if (Array.isArray(raw)) return String(raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isVerifiedAdminRequest(req: MfaAuthenticatedRequest): boolean {
  return isVerifiedAdminPrincipal({
    email: req.user?.email,
    emailVerified: req.user?.email_verified === true,
    adminClaim: req.user?.admin === true,
  });
}

export function isUnverifiedAdminCandidate(req: MfaAuthenticatedRequest): boolean {
  if (!req.user) return false;
  if (req.user.email_verified === true) return false;
  return isAdminPrincipal({
    email: req.user.email,
    adminClaim: req.user.admin === true,
  });
}

export function createAdminSecurityHandlers(deps: AdminSecurityDeps) {
  const getNowMs = () => (deps.nowMs ? deps.nowMs() : Date.now());

  async function safeAudit(
    req: MfaAuthenticatedRequest,
    action: string,
    details: string,
    targetUid?: string,
    targetEmail?: string
  ) {
    if (!req.user?.uid) return;
    const canAudit =
      (typeof req.user.email === 'string' && req.user.email.trim().length > 0) ||
      req.user.admin === true;
    if (!canAudit) return;
    try {
      await deps.recordAdminAudit(req, action, details, targetUid, targetEmail);
    } catch (err: any) {
      console.warn('Admin MFA audit notice:', err?.message || err);
    }
  }

  const requireAuth: express.RequestHandler = async (
    req: MfaAuthenticatedRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized: Sign in is required before accessing protected workspace resources.',
        code: 'AUTH_REQUIRED',
      });
    }

    const idToken = authHeader.split('Bearer ')[1].trim();
    if (!idToken) {
      return res.status(401).json({
        error: 'Unauthorized: Missing session token.',
        code: 'AUTH_REQUIRED',
      });
    }

    try {
      const checkRevoked = Boolean(deps.hasAdminCredentials);
      const decodedToken = await deps.verifyIdToken(idToken, checkRevoked);
      // Enforce verified email at the API boundary; client-side checks alone are not an access control.
      if (decodedToken.email_verified !== true) {
        return res.status(403).json({
          error: 'Forbidden: Verify your email address before accessing BizPulse workspace resources.',
          code: 'EMAIL_NOT_VERIFIED',
        });
      }
      req.user = decodedToken;
      deps.getOrInitUserState(decodedToken.uid, decodedToken.email, {
        displayName: typeof decodedToken.name === 'string' ? decodedToken.name : undefined,
        touchLogin: true,
      });
      return next();
    } catch (err: any) {
      const revoked = err?.code === 'auth/id-token-revoked';
      console.error('Server Firebase ID token verification failed:', err?.message || err);
      return res.status(401).json({
        error: revoked
          ? 'Unauthorized: Your sign-in session was revoked. Please sign in again.'
          : 'Unauthorized: Invalid or expired session token. Please sign in again.',
        code: revoked ? 'TOKEN_REVOKED' : 'INVALID_TOKEN',
      });
    }
  };

  const requireAdmin: express.RequestHandler = async (
    req: MfaAuthenticatedRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized: Sign in is required.',
        code: 'AUTH_REQUIRED',
      });
    }

    if (isUnverifiedAdminCandidate(req)) {
      return res.status(403).json({
        error:
          'Forbidden: Your administrator email address must be verified before accessing administrator controls.',
        code: 'ADMIN_EMAIL_NOT_VERIFIED',
      });
    }

    if (!isVerifiedAdminRequest(req)) {
      return res.status(403).json({
        error: 'Forbidden: Continuum Limited / RELAUNCH administrator access is required.',
        code: 'ADMIN_REQUIRED',
      });
    }

    const userState = deps.getOrInitUserState(req.user.uid, req.user.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Forbidden: This administrator account is suspended.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    let mfaRecord: UserMfaRecord | null = null;
    try {
      mfaRecord = await deps.loadUserMfaRecord(req.user.uid);
    } catch (err: any) {
      console.error('Administrator MFA status check failed (fail-closed):', err?.message || err);
      return res.status(503).json({
        error: 'Administrator MFA verification service is temporarily unavailable. Access denied.',
        code: 'ADMIN_MFA_UNAVAILABLE',
      });
    }

    if (!mfaRecord || !mfaRecord.enabled || !mfaRecord.secretEncrypted) {
      await safeAudit(
        req,
        'ADMIN_MFA_ACCESS_DENIED',
        `Blocked protected admin request (${req.path}) because mandatory MFA is not enrolled.`
      );
      return res.status(403).json({
        error:
          'Mandatory multi-factor authentication enrolment is required before accessing administrator controls.',
        code: 'ADMIN_MFA_ENROLLMENT_REQUIRED',
        mfaRequiredForAdmin: true,
        mfaEnabled: false,
      });
    }

    const assertionHeader = extractAdminMfaAssertionHeader(req);
    const verification = verifyAdminMfaAssertion({
      token: assertionHeader,
      expectedUid: req.user.uid,
      expectedAuthTime: typeof req.user.auth_time === 'number' ? req.user.auth_time : undefined,
      currentRecord: mfaRecord,
      keyMaterial: deps.keyMaterial,
      dataDir: deps.dataDir,
      nowMs: getNowMs(),
    });

    if (!verification.valid || !verification.payload) {
      await safeAudit(
        req,
        'ADMIN_MFA_ACCESS_DENIED',
        `Blocked protected admin request (${req.path}): ${verification.errorCode || 'MFA_REQUIRED'}.`
      );
      return res.status(403).json({
        error:
          verification.errorMessage ||
          'Administrator MFA challenge verification is required for this session.',
        code: verification.errorCode || 'ADMIN_MFA_CHALLENGE_REQUIRED',
        mfaRequiredForAdmin: true,
        mfaEnabled: true,
      });
    }

    req.adminMfaAssertion = verification.payload;
    return next();
  };

  function buildStatusForRequest(
    req: MfaAuthenticatedRequest,
    record: UserMfaRecord | null
  ) {
    const isAdmin = isVerifiedAdminRequest(req);
    const nowMs = getNowMs();
    if (!isAdmin) {
      return buildMfaStatusSummary(record, nowMs, { isAdmin: false });
    }
    const assertionHeader = extractAdminMfaAssertionHeader(req);
    const verification = assertionHeader
      ? verifyAdminMfaAssertion({
          token: assertionHeader,
          expectedUid: req.user!.uid,
          expectedAuthTime: typeof req.user?.auth_time === 'number' ? req.user.auth_time : undefined,
          currentRecord: record,
          keyMaterial: deps.keyMaterial,
          dataDir: deps.dataDir,
          nowMs,
        })
      : { valid: false };

    return buildMfaStatusSummary(record, nowMs, {
      isAdmin: true,
      mfaVerifiedForSession: verification.valid,
      mfaSessionExpiresAt:
        verification.valid && verification.payload
          ? new Date(verification.payload.exp).toISOString()
          : undefined,
    });
  }

  const handleMfaStatus = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    const record = await deps.loadUserMfaRecord(uid);
    return res.json({
      mfa: buildStatusForRequest(req, record),
      emailVerified: req.user?.email_verified === true,
    });
  };

  const handleMfaSetup = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    const userState = deps.getOrInitUserState(uid, req.user?.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Suspended accounts cannot modify multi-factor authentication settings.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    if (isUnverifiedAdminCandidate(req)) {
      return res.status(403).json({
        error: 'Verify your administrator email address before enrolling multi-factor authentication.',
        code: 'ADMIN_EMAIL_NOT_VERIFIED',
      });
    }

    const existingRecord = await deps.loadUserMfaRecord(uid);
    if (existingRecord?.enabled && existingRecord.secretEncrypted) {
      return res.status(409).json({
        error: 'Multi-factor authentication is already enabled on this account.',
        code: 'MFA_ALREADY_ENABLED',
        mfa: buildStatusForRequest(req, existingRecord),
      });
    }

    const { nextRecord, setupPayload } = await beginTotpEnrollment({
      uid,
      email: req.user?.email,
      existingRecord,
      keyMaterial: deps.keyMaterial,
      dataDir: deps.dataDir,
      nowMs: getNowMs(),
    });

    await deps.saveUserMfaRecord(uid, req.user?.email, nextRecord);

    return res.json({
      setup: setupPayload,
      mfa: buildStatusForRequest(req, nextRecord),
    });
  };

  const handleMfaVerifySetup = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    const userState = deps.getOrInitUserState(uid, req.user?.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Suspended accounts cannot modify multi-factor authentication settings.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    if (isUnverifiedAdminCandidate(req)) {
      return res.status(403).json({
        error: 'Verify your administrator email address before completing MFA enrolment.',
        code: 'ADMIN_EMAIL_NOT_VERIFIED',
      });
    }

    const accountLabel = (req.user?.email && req.user.email.trim()) || uid;
    const nowMs = getNowMs();
    const code = String(req.body?.code || '');
    let result: ReturnType<typeof verifyAndActivateTotp>;
    if (deps.verifyAndSaveMfaSetup) {
      result = await deps.verifyAndSaveMfaSetup({ uid, email: req.user?.email, code, accountLabel, nowMs });
    } else {
      const existingRecord = await deps.loadUserMfaRecord(uid);
      result = verifyAndActivateTotp({ record: existingRecord, code, accountLabel, keyMaterial: deps.keyMaterial, dataDir: deps.dataDir, nowMs });
      if (result.nextRecord) await deps.saveUserMfaRecord(uid, req.user?.email, result.nextRecord);
    }

    if (!result.ok || !result.nextRecord) {
      if (isVerifiedAdminRequest(req)) {
        await safeAudit(
          req,
          'ADMIN_MFA_CHALLENGE_FAILED',
          `Administrator MFA enrolment verification failed (${result.errorCode || 'INVALID_MFA_CODE'}).`
        );
      }
      const status =
        result.errorCode === 'MFA_RATE_LIMITED'
          ? 429
          : result.errorCode === 'MFA_ALREADY_ENABLED'
          ? 409
          : 400;
      return res.status(status).json({
        error: result.errorMessage || 'Verification failed.',
        code: result.errorCode || 'INVALID_MFA_CODE',
      });
    }

    if (isVerifiedAdminRequest(req)) {
      const issued = issueAdminMfaAssertion({
        uid,
        authTime: typeof req.user?.auth_time === 'number' ? req.user.auth_time : 0,
        sessionGeneration: result.nextRecord.sessionGeneration ?? 1,
        method: 'totp',
        keyMaterial: deps.keyMaterial,
        dataDir: deps.dataDir,
        nowMs,
      });

      await safeAudit(
        req,
        result.wasRotation ? 'ADMIN_MFA_REENROLLED' : 'ADMIN_MFA_ENROLLED',
        result.wasRotation
          ? 'Administrator completed identity-verified authenticator re-enrolment and regenerated recovery codes.'
          : 'Administrator completed initial authenticator TOTP enrolment and generated single-use recovery codes.'
      );

      return res.json({
        enabled: true,
        mfa: buildMfaStatusSummary(result.nextRecord, nowMs, {
          isAdmin: true,
          mfaVerifiedForSession: true,
          mfaSessionExpiresAt: issued.expiresAt,
        }),
        recoveryCodes: result.recoveryCodes || [],
        mfaAssertion: issued.token,
        mfaSessionExpiresAt: issued.expiresAt,
      });
    }

    return res.json({
      enabled: true,
      mfa: buildMfaStatusSummary(result.nextRecord, nowMs),
      recoveryCodes: result.recoveryCodes || [],
    });
  };

  const handleMfaCancelSetup = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    const existingRecord = await deps.loadUserMfaRecord(uid);
    if (existingRecord && !existingRecord.enabled) {
      const cleared: UserMfaRecord = {
        enabled: false,
        method: 'totp',
        failedAttempts: existingRecord.failedAttempts || [],
        updatedAt: new Date(getNowMs()).toISOString(),
      };
      await deps.saveUserMfaRecord(uid, req.user?.email, cleared);
      return res.json({ canceled: true, mfa: buildStatusForRequest(req, cleared) });
    }
    if (existingRecord && existingRecord.enabled && existingRecord.pendingRecoveryAuthorized) {
      const restored: UserMfaRecord = {
        ...existingRecord,
        updatedAt: new Date(getNowMs()).toISOString(),
      };
      delete restored.pendingSecretEncrypted;
      delete restored.pendingExpiresAt;
      delete restored.pendingRecoveryAuthorized;
      await deps.saveUserMfaRecord(uid, req.user?.email, restored);
      return res.json({ canceled: true, mfa: buildStatusForRequest(req, restored) });
    }
    return res.json({ canceled: false, mfa: buildStatusForRequest(req, existingRecord) });
  };

  const handleMfaChallenge = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    if (isUnverifiedAdminCandidate(req)) {
      return res.status(403).json({
        error: 'Verify your administrator email address before completing an MFA challenge.',
        code: 'ADMIN_EMAIL_NOT_VERIFIED',
      });
    }

    if (!isVerifiedAdminRequest(req)) {
      return res.status(403).json({
        error: 'Administrator privileges are required for administrator MFA session verification.',
        code: 'ADMIN_REQUIRED',
      });
    }

    const uid = req.user!.uid;
    const userState = deps.getOrInitUserState(uid, req.user?.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Suspended accounts cannot complete administrator MFA challenges.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    const nowMs = getNowMs();
    const accountLabel = (req.user?.email && req.user.email.trim()) || uid;
    const code = String(req.body?.code || '');
    let result: ReturnType<typeof verifyAdminMfaChallenge>;
    if (deps.verifyAndSaveAdminMfaChallenge) {
      result = await deps.verifyAndSaveAdminMfaChallenge({ uid, email: req.user?.email, code, accountLabel, nowMs });
    } else {
      const existingRecord = await deps.loadUserMfaRecord(uid);
      if (!existingRecord || !existingRecord.enabled || !existingRecord.secretEncrypted) {
        return res.status(403).json({
          error: 'Mandatory administrator MFA must be enrolled before completing verification.',
          code: 'ADMIN_MFA_ENROLLMENT_REQUIRED',
        });
      }
      result = verifyAdminMfaChallenge({ record: existingRecord, code, accountLabel, keyMaterial: deps.keyMaterial, dataDir: deps.dataDir, nowMs });
      if (result.nextRecord) await deps.saveUserMfaRecord(uid, req.user?.email, result.nextRecord);
    }

    if (!result.ok || !result.nextRecord || !result.method) {
      await safeAudit(
        req,
        'ADMIN_MFA_CHALLENGE_FAILED',
        `Administrator MFA challenge rejected (${result.errorCode || 'INVALID_MFA_CODE'}).`
      );
      const status =
        result.errorCode === 'MFA_RATE_LIMITED'
          ? 429
          : result.errorCode === 'MFA_CODE_REQUIRED'
          ? 400
          : result.errorCode === 'MFA_NOT_ENROLLED'
          ? 403
          : 401;
      return res.status(status).json({
        error: result.errorMessage || 'Multi-factor verification failed.',
        code: result.errorCode === 'MFA_NOT_ENROLLED' ? 'ADMIN_MFA_ENROLLMENT_REQUIRED' : result.errorCode || 'INVALID_MFA_CODE',
      });
    }

    const issued = issueAdminMfaAssertion({
      uid,
      authTime: typeof req.user?.auth_time === 'number' ? req.user.auth_time : 0,
      sessionGeneration: result.nextRecord.sessionGeneration ?? 1,
      method: result.method,
      keyMaterial: deps.keyMaterial,
      dataDir: deps.dataDir,
      nowMs,
    });

    await safeAudit(
      req,
      result.method === 'recovery' ? 'ADMIN_MFA_RECOVERY_CODE_USED' : 'ADMIN_MFA_VERIFIED',
      result.method === 'recovery'
        ? `Administrator authenticated using a single-use recovery code (${result.recoveryCodesRemaining ?? 0} remaining).`
        : 'Administrator completed authenticator TOTP verification for this session.'
    );

    return res.json({
      verified: true,
      method: result.method,
      mfaAssertion: issued.token,
      mfaSessionExpiresAt: issued.expiresAt,
      mfa: buildMfaStatusSummary(result.nextRecord, nowMs, {
        isAdmin: true,
        mfaVerifiedForSession: true,
        mfaSessionExpiresAt: issued.expiresAt,
      }),
    });
  };

  const handleMfaRecover = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    if (isUnverifiedAdminCandidate(req)) {
      return res.status(403).json({
        error: 'Verify your administrator email address before initiating MFA recovery.',
        code: 'ADMIN_EMAIL_NOT_VERIFIED',
      });
    }

    if (!isVerifiedAdminRequest(req)) {
      return res.status(403).json({
        error: 'Administrator privileges are required for administrator MFA recovery.',
        code: 'ADMIN_REQUIRED',
      });
    }

    const uid = req.user!.uid;
    const userState = deps.getOrInitUserState(uid, req.user?.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Suspended accounts cannot modify MFA configuration.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    const nowMs = getNowMs();
    const nowSec = Math.floor(nowMs / 1000);
    const authTime = typeof req.user?.auth_time === 'number' ? req.user.auth_time : 0;
    if (!authTime || nowSec - authTime > ADMIN_REAUTH_MAX_AGE_SECONDS) {
      return res.status(403).json({
        error:
          'Fresh identity verification is required. Please re-enter your password to confirm your sign-in within the last 10 minutes before resetting your authenticator.',
        code: 'REAUTH_REQUIRED',
      });
    }

    const assertionHeader = extractAdminMfaAssertionHeader(req);
    const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';
    let result: Awaited<ReturnType<typeof beginAdminMfaRecovery>>;
    if (deps.beginAndSaveAdminMfaRecovery) {
      result = await deps.beginAndSaveAdminMfaRecovery({
        uid, email: req.user?.email, recoveryCode, assertionToken: assertionHeader, authTime, nowMs,
      });
    } else {
      const existingRecord = await deps.loadUserMfaRecord(uid);
      const activeAssertionCheck = assertionHeader
        ? verifyAdminMfaAssertion({ token: assertionHeader, expectedUid: uid, expectedAuthTime: authTime, currentRecord: existingRecord, keyMaterial: deps.keyMaterial, dataDir: deps.dataDir, nowMs })
        : { valid: false };
      result = await beginAdminMfaRecovery({
        uid, email: req.user?.email, existingRecord, recoveryCode,
        allowActiveAssertion: activeAssertionCheck.valid,
        keyMaterial: deps.keyMaterial, dataDir: deps.dataDir, nowMs,
      });
      if (result.nextRecord) await deps.saveUserMfaRecord(uid, req.user?.email, result.nextRecord);
    }

    if (!result.ok || !result.nextRecord || !result.setupPayload) {
      await safeAudit(
        req,
        'ADMIN_MFA_RECOVERY_FAILED',
        `Administrator MFA recovery request rejected (${result.errorCode || 'INVALID_RECOVERY_CODE'}).`
      );
      const status =
        result.errorCode === 'MFA_RATE_LIMITED'
          ? 429
          : result.errorCode === 'RECOVERY_CODE_REQUIRED'
          ? 400
          : 403;
      return res.status(status).json({
        error: result.errorMessage || 'Unable to initiate administrator MFA recovery.',
        code: result.errorCode || 'INVALID_RECOVERY_CODE',
      });
    }

    await safeAudit(
      req,
      'ADMIN_MFA_RECOVERY_STARTED',
      'Administrator initiated identity-verified authenticator re-enrolment; prior MFA assertions revoked.'
    );

    return res.json({
      setup: result.setupPayload,
      mfa: buildMfaStatusSummary(result.nextRecord, nowMs, {
        isAdmin: true,
        mfaVerifiedForSession: false,
      }),
    });
  };

  const handleMfaDisable = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    const userState = deps.getOrInitUserState(uid, req.user?.email);
    if (resolveAccountLifecycleStatus(userState) === 'suspended') {
      return res.status(403).json({
        error: 'Suspended accounts cannot modify multi-factor authentication settings.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    // Administrators are strictly barred from disabling mandatory MFA.
    if (
      isVerifiedAdminRequest(req) ||
      isAdminPrincipal({ email: req.user?.email, adminClaim: req.user?.admin === true })
    ) {
      await safeAudit(
        req,
        'ADMIN_MFA_DISABLE_BLOCKED',
        'Blocked attempt to disable mandatory administrator multi-factor authentication.'
      );
      return res.status(403).json({
        error:
          'Multi-factor authentication is mandatory for BizPulse administrators and cannot be turned off. Use identity-verified authenticator re-enrolment if changing devices.',
        code: 'MFA_MANDATORY_FOR_ADMIN',
      });
    }

    const existingRecord = await deps.loadUserMfaRecord(uid);
    const accountLabel = (req.user?.email && req.user.email.trim()) || uid;
    const result = verifyDisableTotp({
      record: existingRecord,
      code: typeof req.body?.code === 'string' ? req.body.code : '',
      accountLabel,
      keyMaterial: deps.keyMaterial,
      dataDir: deps.dataDir,
      nowMs: getNowMs(),
    });

    if (!result.ok || !result.nextRecord) {
      if (result.nextRecord) {
        await deps.saveUserMfaRecord(uid, req.user?.email, result.nextRecord);
      }
      return res.status(result.errorCode === 'MFA_RATE_LIMITED' ? 429 : 400).json({
        error: result.errorMessage || 'Unable to disable MFA.',
        code: result.errorCode || 'INVALID_MFA_CODE',
      });
    }

    await deps.saveUserMfaRecord(uid, req.user?.email, result.nextRecord);
    return res.json({
      disabled: true,
      mfa: buildMfaStatusSummary(result.nextRecord, getNowMs()),
    });
  };

  const handleMfaRevokeSession = async (req: MfaAuthenticatedRequest, res: express.Response) => {
    const uid = req.user!.uid;
    if (!isVerifiedAdminRequest(req)) {
      return res.json({ revoked: false });
    }
    const existingRecord = await deps.loadUserMfaRecord(uid);
    if (!existingRecord) {
      return res.json({ revoked: false });
    }
    const assertionHeader = extractAdminMfaAssertionHeader(req);
    const check = assertionHeader
      ? verifyAdminMfaAssertion({
          token: assertionHeader,
          expectedUid: uid,
          expectedAuthTime: typeof req.user?.auth_time === 'number' ? req.user.auth_time : undefined,
          currentRecord: existingRecord,
          keyMaterial: deps.keyMaterial,
          dataDir: deps.dataDir,
          nowMs: getNowMs(),
        })
      : { valid: false };

    const updated = revokeAdminMfaSession(existingRecord, check.payload?.jti, getNowMs());
    if (updated) {
      await deps.saveUserMfaRecord(uid, req.user?.email, updated);
      await safeAudit(
        req,
        'ADMIN_MFA_SESSION_REVOKED',
        'Administrator MFA session assertion revoked.'
      );
    }
    return res.json({ revoked: true });
  };

  return {
    requireAuth,
    requireAdmin,
    handleMfaStatus,
    handleMfaSetup,
    handleMfaVerifySetup,
    handleMfaCancelSetup,
    handleMfaChallenge,
    handleMfaRecover,
    handleMfaDisable,
    handleMfaRevokeSession,
  };
}
