import fs from 'fs';
import path from 'path';
import type { UserMfaRecord } from './mfaService';

export type CanonicalTierId =
  | 'free_trial'
  | 'starter_monthly'
  | 'growth_monthly'
  | 'business_plus_monthly';
export type UsageBucket = 'coach' | 'documents' | 'recommendations';

export interface PlanDefinition {
  tierId: CanonicalTierId;
  planName: string;
  priceMonthlyNzd: number;
  maxCustomCases: number;
  coachMessagesPerMonth: number;
  documentAuditsPerMonth: number;
  recommendationsPerMonth: number;
  description: string;
}

export const SAAS_PLANS: Record<CanonicalTierId, PlanDefinition> = {
  free_trial: {
    tierId: 'free_trial',
    planName: 'Free Forever',
    priceMonthlyNzd: 0,
    maxCustomCases: 1,
    coachMessagesPerMonth: 15,
    documentAuditsPerMonth: 2,
    recommendationsPerMonth: 3,
    description:
      '1 private business workspace, 15 monthly AI Coach/Challenge turns, 2 document audits, 3 diagnostics.',
  },
  starter_monthly: {
    tierId: 'starter_monthly',
    planName: 'Starter',
    priceMonthlyNzd: 29,
    maxCustomCases: 3,
    coachMessagesPerMonth: 35,
    documentAuditsPerMonth: 10,
    recommendationsPerMonth: 10,
    description:
      'Up to 3 active business workspaces, 35 AI Coach/Challenge turns/mo, 10 document audits/mo, 10 diagnostics/reviews.',
  },
  growth_monthly: {
    tierId: 'growth_monthly',
    planName: 'Growth',
    priceMonthlyNzd: 59,
    maxCustomCases: 10,
    coachMessagesPerMonth: 150,
    documentAuditsPerMonth: 40,
    recommendationsPerMonth: 30,
    description:
      'Up to 10 active business workspaces, 150 AI Coach/Challenge turns/mo, 40 document audits/mo, 30 diagnostics/reviews.',
  },
  business_plus_monthly: {
    tierId: 'business_plus_monthly',
    planName: 'Business Plus',
    priceMonthlyNzd: 99,
    maxCustomCases: 30,
    coachMessagesPerMonth: 500,
    documentAuditsPerMonth: 150,
    recommendationsPerMonth: 100,
    description:
      'Up to 30 multi-entity business workspaces, 500 AI turns/mo, 150 document audits/mo, 100 diagnostics/reviews.',
  },
};

export function normalizeTierId(raw?: string | null): CanonicalTierId {
  if (raw === 'starter_monthly' || raw === 'essential_monthly') return 'starter_monthly';
  if (raw === 'growth_monthly') return 'growth_monthly';
  if (raw === 'business_plus_monthly' || raw === 'founding_monthly') return 'business_plus_monthly';
  return 'free_trial';
}

export interface MonthlyUsageCounters {
  coachMessages: number;
  documentAudits: number;
  recommendations: number;
  promptTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  requestCount: number;
}

export type AccountLifecycleStatus = 'active' | 'inactive' | 'suspended';
export type AdminFeedbackStatus = 'new' | 'reviewed' | 'planned' | 'resolved';

export interface ServerBusinessSummary {
  caseId: string;
  name: string;
  industry: string;
  country: string;
  currency?: string;
  isDemonstrationCase?: boolean;
  updatedAt: string;
}

export interface ServerUserAccountState {
  uid: string;
  email?: string;
  displayName?: string;
  registeredAt?: string;
  lastLoginAt?: string;
  accountStatus?: AccountLifecycleStatus;
  statusReason?: string;
  subscriptionTier: CanonicalTierId;
  subscriptionStatus: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  currentPeriodEnd?: string | null;
  ownedCaseIds: string[];
  businessSummaries?: Record<string, ServerBusinessSummary>;
  monthlyUsage: Record<string, MonthlyUsageCounters>;
  mfa?: UserMfaRecord;
  updatedAt: string;
}

export interface PilotFeedbackStoreRecord {
  id: string;
  uid: string;
  email?: string;
  userName?: string;
  businessName?: string;
  caseId?: string;
  area: string;
  rating: number;
  comment: string;
  status?: AdminFeedbackStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AdminAuditLogRecord {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetUid?: string;
  targetEmail?: string;
  details: string;
  createdAt: string;
}

export interface PersistentSaasStoreData {
  users: Record<string, ServerUserAccountState>;
  caseOwners: Record<string, string>;
  processedWebhookEventIds: string[];
  pilotFeedback?: PilotFeedbackStoreRecord[];
  adminAuditLogs?: AdminAuditLogRecord[];
}

export function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

export function createEmptyMonthlyCounters(): MonthlyUsageCounters {
  return {
    coachMessages: 0,
    documentAudits: 0,
    recommendations: 0,
    promptTokens: 0,
    outputTokens: 0,
    thinkingTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    requestCount: 0,
  };
}

/**
 * Resolves the effective plan for quota enforcement.
 * Paid tiers require an active/trialing/canceling status; past_due, unpaid, or canceled
 * accounts drop safely to Free Trial quotas without deleting saved user data.
 */
export function resolveEffectivePlan(userState: ServerUserAccountState): PlanDefinition {
  const tier = normalizeTierId(userState.subscriptionTier);
  if (tier === 'free_trial') return SAAS_PLANS.free_trial;
  const status = String(userState.subscriptionStatus || 'free').toLowerCase();
  if (status === 'active' || status === 'trialing' || status === 'canceling') {
    return SAAS_PLANS[tier];
  }
  return SAAS_PLANS.free_trial;
}

const DEFAULT_INITIAL_ADMIN_EMAILS = ['vish@relaunch.co.nz'];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS || '';
  const configured = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const allowed = configured.length > 0 ? configured : DEFAULT_INITIAL_ADMIN_EMAILS;
  return allowed.includes(email.trim().toLowerCase());
}

export function isAdminPrincipal(params?: {
  email?: string | null;
  emailVerified?: boolean;
  adminClaim?: boolean;
}): boolean {
  if (!params) return false;
  if (params.emailVerified === false) return false;
  if (params.adminClaim === true) return true;
  return isAdminEmail(params.email);
}

export function isVerifiedAdminPrincipal(params?: {
  email?: string | null;
  emailVerified?: boolean;
  adminClaim?: boolean;
}): boolean {
  if (!params || params.emailVerified !== true) return false;
  if (params.adminClaim === true) return true;
  return isAdminEmail(params.email);
}

export function resolveAccountLifecycleStatus(userState: Partial<ServerUserAccountState>): AccountLifecycleStatus {
  if (userState.accountStatus === 'suspended') return 'suspended';
  if (userState.accountStatus === 'inactive') return 'inactive';
  const lastSeenIso = userState.lastLoginAt || userState.updatedAt;
  if (lastSeenIso) {
    const ageMs = Date.now() - new Date(lastSeenIso).getTime();
    if (Number.isFinite(ageMs) && ageMs > 30 * 24 * 60 * 60 * 1000) {
      return 'inactive';
    }
  }
  return 'active';
}

const USER_TARGETED_ADMIN_ACTIONS = new Set([
  'UPDATE_ACCOUNT_STATUS',
  'UPDATE_FEEDBACK_STATUS',
]);

export function buildAdminAuditRecord(
  entry: Omit<AdminAuditLogRecord, 'id' | 'createdAt'>
): AdminAuditLogRecord {
  const adminUid = typeof entry.adminUid === 'string' ? entry.adminUid.trim() : '';
  const adminEmail = typeof entry.adminEmail === 'string' ? entry.adminEmail.trim() : '';
  const action = typeof entry.action === 'string' ? entry.action.trim() : '';
  const details = typeof entry.details === 'string' ? entry.details.trim().slice(0, 400) : '';
  const targetUid = typeof entry.targetUid === 'string' ? entry.targetUid.trim() : '';
  const targetEmail = typeof entry.targetEmail === 'string' ? entry.targetEmail.trim() : '';

  if (!adminUid) {
    throw new Error('Admin audit record requires a valid adminUid.');
  }
  if (!adminEmail) {
    throw new Error('Admin audit record requires a valid adminEmail.');
  }
  if (!action) {
    throw new Error('Admin audit record requires a valid action.');
  }
  if (!details) {
    throw new Error('Admin audit record requires non-empty details.');
  }
  if (USER_TARGETED_ADMIN_ACTIONS.has(action) && !targetUid) {
    throw new Error(`Admin audit action "${action}" requires a valid targetUid.`);
  }

  const record: AdminAuditLogRecord = {
    id: `adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    adminUid,
    adminEmail,
    action,
    details,
    createdAt: new Date().toISOString(),
  };

  if (targetUid) {
    record.targetUid = targetUid;
  }
  if (targetEmail) {
    record.targetEmail = targetEmail;
  }

  return record;
}

export function assertNoUndefinedFirestoreValues(value: unknown, pathLabel = 'root'): void {
  if (value === undefined) {
    throw new Error(`Invalid Firestore document: undefined value at "${pathLabel}".`);
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      assertNoUndefinedFirestoreValues(item, `${pathLabel}[${idx}]`);
    });
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (nested === undefined) {
        throw new Error(`Invalid Firestore document: undefined value at "${pathLabel}.${key}".`);
      }
      assertNoUndefinedFirestoreValues(nested, `${pathLabel}.${key}`);
    }
  }
}

export function buildFirestoreAdminAuditDoc(record: AdminAuditLogRecord): AdminAuditLogRecord {
  const id = typeof record.id === 'string' ? record.id.trim() : '';
  const adminUid = typeof record.adminUid === 'string' ? record.adminUid.trim() : '';
  const adminEmail = typeof record.adminEmail === 'string' ? record.adminEmail.trim() : '';
  const action = typeof record.action === 'string' ? record.action.trim() : '';
  const details = typeof record.details === 'string' ? record.details.trim().slice(0, 400) : '';
  const createdAt = typeof record.createdAt === 'string' ? record.createdAt.trim() : '';
  const targetUid = typeof record.targetUid === 'string' ? record.targetUid.trim() : '';
  const targetEmail = typeof record.targetEmail === 'string' ? record.targetEmail.trim() : '';

  if (!id || !adminUid || !adminEmail || !action || !details || !createdAt) {
    throw new Error('Admin audit Firestore document is missing required identifier or metadata fields.');
  }
  if (USER_TARGETED_ADMIN_ACTIONS.has(action) && !targetUid) {
    throw new Error(`Admin audit Firestore document for "${action}" requires a valid targetUid.`);
  }

  const doc: AdminAuditLogRecord = {
    id,
    adminUid,
    adminEmail,
    action,
    details,
    createdAt,
  };
  if (targetUid) {
    doc.targetUid = targetUid;
  }
  if (targetEmail) {
    doc.targetEmail = targetEmail;
  }

  assertNoUndefinedFirestoreValues(doc, 'adminAuditLog');
  return doc;
}

export function buildFirestoreUserBillingDoc(userState: ServerUserAccountState): Record<string, unknown> {
  const uid = typeof userState.uid === 'string' ? userState.uid.trim() : '';
  if (!uid) {
    throw new Error('User billing Firestore document requires a valid uid.');
  }

  const sanitizedSummaries: Record<string, ServerBusinessSummary> = {};
  for (const [caseId, summary] of Object.entries(userState.businessSummaries || {})) {
    if (!caseId || !summary) continue;
    sanitizedSummaries[caseId] = {
      caseId: String(summary.caseId || caseId),
      name: String(summary.name || 'Unnamed Business'),
      industry: String(summary.industry || 'Other'),
      country: String(summary.country || 'New Zealand'),
      currency: String(summary.currency || 'NZD'),
      isDemonstrationCase: Boolean(summary.isDemonstrationCase || caseId === 'case-demo-msp-nz'),
      updatedAt: String(summary.updatedAt || userState.updatedAt || new Date().toISOString()),
    };
  }

  const doc: Record<string, unknown> = {
    uid,
    accountStatus: userState.accountStatus || 'active',
    statusReason: userState.statusReason ? String(userState.statusReason).trim().slice(0, 240) : null,
    subscriptionTier: normalizeTierId(userState.subscriptionTier),
    subscriptionStatus: String(userState.subscriptionStatus || 'free'),
    stripeCustomerId: userState.stripeCustomerId ?? null,
    stripeSubscriptionId: userState.stripeSubscriptionId ?? null,
    currentPeriodEnd: userState.currentPeriodEnd ?? null,
    ownedCaseIds: Array.isArray(userState.ownedCaseIds) ? userState.ownedCaseIds.filter(Boolean) : [],
    businessSummaries: sanitizedSummaries,
    monthlyUsage: userState.monthlyUsage || {},
    updatedAt: userState.updatedAt || new Date().toISOString(),
  };

  if (typeof userState.email === 'string' && userState.email.trim()) {
    doc.email = userState.email.trim();
  }
  if (typeof userState.displayName === 'string' && userState.displayName.trim()) {
    doc.displayName = userState.displayName.trim().slice(0, 120);
  }
  if (typeof userState.registeredAt === 'string' && userState.registeredAt.trim()) {
    doc.registeredAt = userState.registeredAt.trim();
  }
  if (typeof userState.lastLoginAt === 'string' && userState.lastLoginAt.trim()) {
    doc.lastLoginAt = userState.lastLoginAt.trim();
  }

  assertNoUndefinedFirestoreValues(doc, 'userBilling');
  return doc;
}

export class DurableSaasStore {
  private filePath: string;
  private cached: PersistentSaasStoreData | null = null;

  constructor(filePath?: string) {
    if (filePath) {
      this.filePath = filePath;
    } else {
      const dataDir =
        process.env.BIZPULSE_DATA_DIR?.trim() || path.resolve(process.cwd(), '.bizpulse-data');
      this.filePath = path.join(dataDir, 'saas-state.json');
    }
  }

  getFilePath(): string {
    return this.filePath;
  }

  getDataDir(): string {
    return path.dirname(this.filePath);
  }

  resetCache(): void {
    this.cached = null;
  }

  load(): PersistentSaasStoreData {
    if (this.cached) return this.cached;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.cached = {
          users: parsed?.users && typeof parsed.users === 'object' ? parsed.users : {},
          caseOwners:
            parsed?.caseOwners && typeof parsed.caseOwners === 'object' ? parsed.caseOwners : {},
          processedWebhookEventIds: Array.isArray(parsed?.processedWebhookEventIds)
            ? parsed.processedWebhookEventIds.slice(-500)
            : [],
          pilotFeedback: Array.isArray(parsed?.pilotFeedback)
            ? parsed.pilotFeedback.slice(-500)
            : [],
          adminAuditLogs: Array.isArray(parsed?.adminAuditLogs)
            ? parsed.adminAuditLogs.slice(0, 1000)
            : [],
        };
        return this.cached;
      }
    } catch (err: any) {
      console.warn('SaaS store read notice, starting fresh:', err?.message || err);
    }
    this.cached = {
      users: {},
      caseOwners: {},
      processedWebhookEventIds: [],
      pilotFeedback: [],
      adminAuditLogs: [],
    };
    return this.cached;
  }

  save(): void {
    if (!this.cached) return;
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.cached, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err: any) {
      console.warn('Could not persist SaaS state store:', err?.message || err);
    }
  }

  getUser(uid: string): ServerUserAccountState | null {
    if (!uid) return null;
    const state = this.load();
    return state.users[uid] || null;
  }

  getUserMfaRecord(uid: string): UserMfaRecord | null {
    const user = this.getUser(uid);
    return user?.mfa || null;
  }

  setUserMfaRecord(uid: string, email: string | undefined, mfa: UserMfaRecord): UserMfaRecord {
    const user = this.getOrInitUser(uid, email);
    user.mfa = mfa;
    user.updatedAt = new Date().toISOString();
    this.save();
    return mfa;
  }

  getOrInitUser(
    uid: string,
    email?: string,
    opts?: { displayName?: string; touchLogin?: boolean; registeredAt?: string }
  ): ServerUserAccountState {
    const state = this.load();
    const nowIso = new Date().toISOString();
    let changed = false;

    if (!state.users[uid]) {
      const initialUser: ServerUserAccountState = {
        uid,
        registeredAt: opts?.registeredAt || nowIso,
        lastLoginAt: nowIso,
        accountStatus: 'active',
        subscriptionTier: 'free_trial',
        subscriptionStatus: 'free',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        currentPeriodEnd: null,
        ownedCaseIds: [],
        businessSummaries: {},
        monthlyUsage: {},
        updatedAt: nowIso,
      };
      if (email?.trim()) {
        initialUser.email = email.trim();
      }
      if (opts?.displayName?.trim()) {
        initialUser.displayName = opts.displayName.trim().slice(0, 120);
      }
      state.users[uid] = initialUser;
      changed = true;
    } else {
      const existing = state.users[uid];
      if (email && existing.email !== email) {
        existing.email = email;
        changed = true;
      }
      if (opts?.displayName?.trim() && !existing.displayName) {
        existing.displayName = opts.displayName.trim().slice(0, 120);
        changed = true;
      }
      if (!existing.registeredAt) {
        existing.registeredAt = opts?.registeredAt || existing.updatedAt || nowIso;
        changed = true;
      }
      if (!existing.accountStatus) {
        existing.accountStatus = 'active';
        changed = true;
      }
      if (opts?.touchLogin) {
        const lastMs = existing.lastLoginAt ? new Date(existing.lastLoginAt).getTime() : 0;
        if (!lastMs || Date.now() - lastMs > 5 * 60 * 1000) {
          existing.lastLoginAt = nowIso;
          changed = true;
        }
      }
    }

    const monthKey = getCurrentMonthKey();
    if (!state.users[uid].monthlyUsage[monthKey]) {
      state.users[uid].monthlyUsage[monthKey] = createEmptyMonthlyCounters();
      changed = true;
    }
    if (changed) {
      this.save();
    }
    return state.users[uid];
  }

  recordBusinessSummary(uid: string, summary: ServerBusinessSummary): void {
    if (!uid || !summary?.caseId) return;
    const userState = this.getOrInitUser(uid);
    if (!userState.businessSummaries) {
      userState.businessSummaries = {};
    }
    userState.businessSummaries[summary.caseId] = {
      caseId: String(summary.caseId).slice(0, 120),
      name: String(summary.name || 'Unnamed Business').trim().slice(0, 140),
      industry: String(summary.industry || 'Other').trim().slice(0, 80),
      country: String(summary.country || 'New Zealand').trim().slice(0, 80),
      currency: summary.currency ? String(summary.currency).trim().slice(0, 10) : 'NZD',
      isDemonstrationCase: Boolean(summary.isDemonstrationCase || summary.caseId === 'case-demo-msp-nz'),
      updatedAt: summary.updatedAt || new Date().toISOString(),
    };
    if (!userState.ownedCaseIds.includes(summary.caseId)) {
      userState.ownedCaseIds.push(summary.caseId);
    }
    this.save();
  }

  setUserAccountStatus(
    uid: string,
    status: AccountLifecycleStatus,
    reason?: string
  ): ServerUserAccountState | null {
    const state = this.load();
    const userState = state.users[uid];
    if (!userState) return null;
    userState.accountStatus = status;
    const trimmedReason = reason ? String(reason).trim().slice(0, 240) : '';
    if (trimmedReason) {
      userState.statusReason = trimmedReason;
    } else {
      delete userState.statusReason;
    }
    userState.updatedAt = new Date().toISOString();
    this.save();
    return userState;
  }

  updateFeedbackStatus(
    feedbackId: string,
    status: AdminFeedbackStatus,
    adminEmail: string
  ): PilotFeedbackStoreRecord | null {
    const state = this.load();
    if (!Array.isArray(state.pilotFeedback)) return null;
    const item = state.pilotFeedback.find((f) => f.id === feedbackId);
    if (!item) return null;
    item.status = status;
    item.reviewedBy = adminEmail;
    item.reviewedAt = new Date().toISOString();
    this.save();
    return item;
  }

  addAuditLog(entry: Omit<AdminAuditLogRecord, 'id' | 'createdAt'>): AdminAuditLogRecord {
    const record = buildAdminAuditRecord(entry);
    const state = this.load();
    if (!Array.isArray(state.adminAuditLogs)) {
      state.adminAuditLogs = [];
    }
    state.adminAuditLogs.unshift(record);
    if (state.adminAuditLogs.length > 1000) {
      state.adminAuditLogs = state.adminAuditLogs.slice(0, 1000);
    }
    this.save();
    return record;
  }

  hasProcessedWebhookEvent(eventId: string): boolean {
    if (!eventId) return false;
    return this.load().processedWebhookEventIds.includes(eventId);
  }

  markWebhookEventProcessed(eventId: string): void {
    if (!eventId) return;
    const state = this.load();
    if (!state.processedWebhookEventIds.includes(eventId)) {
      state.processedWebhookEventIds.push(eventId);
      if (state.processedWebhookEventIds.length > 500) {
        state.processedWebhookEventIds = state.processedWebhookEventIds.slice(-500);
      }
      this.save();
    }
  }

  addPilotFeedbackEntry(entry: PilotFeedbackStoreRecord): PilotFeedbackStoreRecord {
    const state = this.load();
    if (!Array.isArray(state.pilotFeedback)) {
      state.pilotFeedback = [];
    }
    state.pilotFeedback.unshift(entry);
    if (state.pilotFeedback.length > 500) {
      state.pilotFeedback = state.pilotFeedback.slice(0, 500);
    }
    this.save();
    return entry;
  }

  findUserByStripeIds(subscriptionId?: string | null, customerId?: string | null): ServerUserAccountState | null {
    const users = Object.values(this.load().users);
    if (subscriptionId) {
      const bySub = users.find((u) => u.stripeSubscriptionId === subscriptionId);
      if (bySub) return bySub;
    }
    if (customerId) {
      const byCust = users.find((u) => u.stripeCustomerId === customerId);
      if (byCust) return byCust;
    }
    return null;
  }

  applyStripeWebhookEvent(event: {
    id?: string;
    type: string;
    data?: { object?: any };
  }): { handled: boolean; duplicate: boolean; affectedUid?: string } {
    if (event.id && this.hasProcessedWebhookEvent(event.id)) {
      return { handled: false, duplicate: true };
    }
    if (event.id) {
      this.markWebhookEventProcessed(event.id);
    }

    const obj = event.data?.object || {};
    let affectedUid: string | undefined;

    if (event.type === 'checkout.session.completed') {
      const userId = obj?.metadata?.userId;
      if (userId && obj.payment_status === 'paid') {
        const canonicalTier = normalizeTierId(obj.metadata?.tierId || 'starter_monthly');
        const userState = this.getOrInitUser(userId, obj.customer_details?.email);
        userState.subscriptionTier = canonicalTier;
        userState.subscriptionStatus = 'active';
        if (typeof obj.customer === 'string') userState.stripeCustomerId = obj.customer;
        if (typeof obj.subscription === 'string') userState.stripeSubscriptionId = obj.subscription;
        userState.updatedAt = new Date().toISOString();
        this.save();
        affectedUid = userId;
      }
    } else if (event.type === 'invoice.paid') {
      const subId = typeof obj.subscription === 'string' ? obj.subscription : null;
      const custId = typeof obj.customer === 'string' ? obj.customer : null;
      const targetUser =
        this.findUserByStripeIds(subId, custId) ||
        (obj.subscription_details?.metadata?.userId
          ? this.getOrInitUser(obj.subscription_details.metadata.userId)
          : null);
      if (targetUser) {
        if (targetUser.subscriptionTier === 'free_trial' && obj.subscription_details?.metadata?.tierId) {
          targetUser.subscriptionTier = normalizeTierId(obj.subscription_details.metadata.tierId);
        }
        if (targetUser.subscriptionStatus !== 'canceling') {
          targetUser.subscriptionStatus = 'active';
        }
        const periodEndSec = obj.lines?.data?.[0]?.period?.end;
        if (periodEndSec) {
          targetUser.currentPeriodEnd = new Date(Number(periodEndSec) * 1000).toISOString();
        }
        if (subId) targetUser.stripeSubscriptionId = subId;
        if (custId) targetUser.stripeCustomerId = custId;
        targetUser.updatedAt = new Date().toISOString();
        this.save();
        affectedUid = targetUser.uid;
      }
    } else if (event.type === 'invoice.payment_failed') {
      const subId = typeof obj.subscription === 'string' ? obj.subscription : null;
      const custId = typeof obj.customer === 'string' ? obj.customer : null;
      const targetUser = this.findUserByStripeIds(subId, custId);
      if (targetUser) {
        targetUser.subscriptionStatus = 'past_due';
        targetUser.updatedAt = new Date().toISOString();
        this.save();
        affectedUid = targetUser.uid;
      }
    } else if (event.type === 'customer.subscription.updated') {
      const subId = typeof obj.id === 'string' ? obj.id : null;
      const custId = typeof obj.customer === 'string' ? obj.customer : null;
      const targetUser =
        this.findUserByStripeIds(subId, custId) ||
        (obj.metadata?.userId ? this.getOrInitUser(obj.metadata.userId) : null);
      if (targetUser) {
        if (obj.metadata?.tierId) {
          targetUser.subscriptionTier = normalizeTierId(obj.metadata.tierId);
        }
        const stripeStatus = String(obj.status || '').toLowerCase();
        if (obj.cancel_at_period_end && (stripeStatus === 'active' || stripeStatus === 'trialing')) {
          targetUser.subscriptionStatus = 'canceling';
        } else if (stripeStatus === 'active' || stripeStatus === 'trialing') {
          targetUser.subscriptionStatus = 'active';
        } else if (stripeStatus === 'past_due' || stripeStatus === 'unpaid') {
          targetUser.subscriptionStatus = 'past_due';
        } else if (stripeStatus === 'canceled') {
          targetUser.subscriptionTier = 'free_trial';
          targetUser.subscriptionStatus = 'canceled';
          targetUser.stripeSubscriptionId = null;
        }
        if (obj.current_period_end) {
          targetUser.currentPeriodEnd = new Date(Number(obj.current_period_end) * 1000).toISOString();
        }
        targetUser.updatedAt = new Date().toISOString();
        this.save();
        affectedUid = targetUser.uid;
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const subId = typeof obj.id === 'string' ? obj.id : null;
      const custId = typeof obj.customer === 'string' ? obj.customer : null;
      const targetUser = this.findUserByStripeIds(subId, custId);
      if (targetUser) {
        targetUser.subscriptionTier = 'free_trial';
        targetUser.subscriptionStatus = 'canceled';
        targetUser.stripeSubscriptionId = null;
        targetUser.updatedAt = new Date().toISOString();
        this.save();
        affectedUid = targetUser.uid;
      }
    } else {
      return { handled: false, duplicate: false };
    }

    return { handled: true, duplicate: false, affectedUid };
  }

  buildAccountUsageSummary(
    uid: string,
    stripeConfigured: boolean,
    billingMode: 'live' | 'test' | 'unconfigured',
    email?: string | null,
    adminClaim?: boolean,
    emailVerified?: boolean
  ) {
    const userState = this.getOrInitUser(uid, email || undefined);
    const monthKey = getCurrentMonthKey();
    const counters = userState.monthlyUsage[monthKey];
    const effectivePlan = resolveEffectivePlan(userState);
    const storedPlan = SAAS_PLANS[normalizeTierId(userState.subscriptionTier)];
    const USD_TO_NZD = 1.65;

    return {
      monthKey,
      limits: {
        maxCustomCases: effectivePlan.maxCustomCases,
        coachMessagesPerMonth: effectivePlan.coachMessagesPerMonth,
        documentAuditsPerMonth: effectivePlan.documentAuditsPerMonth,
        recommendationsPerMonth: effectivePlan.recommendationsPerMonth,
      },
      used: {
        coachMessages: counters.coachMessages,
        documentAudits: counters.documentAudits,
        recommendations: counters.recommendations,
      },
      remaining: {
        coachMessages: Math.max(0, effectivePlan.coachMessagesPerMonth - counters.coachMessages),
        documentAudits: Math.max(0, effectivePlan.documentAuditsPerMonth - counters.documentAudits),
        recommendations: Math.max(0, effectivePlan.recommendationsPerMonth - counters.recommendations),
      },
      tokenUsage: {
        promptTokens: counters.promptTokens,
        outputTokens: counters.outputTokens,
        thinkingTokens: counters.thinkingTokens,
        totalTokens: counters.totalTokens,
        estimatedCostUsd: Number(counters.estimatedCostUsd.toFixed(4)),
        estimatedCostNzd: Number((counters.estimatedCostUsd * USD_TO_NZD).toFixed(4)),
        requestCount: counters.requestCount,
      },
      subscription: {
        tierId: effectivePlan.tierId,
        planName:
          userState.subscriptionStatus === 'past_due' && storedPlan.tierId !== 'free_trial'
            ? `${storedPlan.planName} (Payment Past Due)`
            : effectivePlan.planName,
        priceMonthlyNzd: storedPlan.priceMonthlyNzd,
        status: userState.subscriptionStatus || 'free',
        currentPeriodEnd: userState.currentPeriodEnd || null,
        stripeCustomerId: userState.stripeCustomerId || null,
        stripeSubscriptionId: userState.stripeSubscriptionId || null,
        stripeConfigured,
        billingMode,
        pilotMode: !stripeConfigured,
        isAdmin: isAdminPrincipal({ email: email || userState.email, adminClaim, emailVerified }),
        accountStatus: resolveAccountLifecycleStatus(userState),
      },
    };
  }

  buildAdminOverview(params?: {
    authUsers?: Array<{
      uid: string;
      email?: string;
      displayName?: string;
      registeredAt?: string;
      lastLoginAt?: string;
      adminClaim?: boolean;
    }>;
    businessesByUid?: Record<string, ServerBusinessSummary[]>;
  }) {
    const state = this.load();
    const monthKey = getCurrentMonthKey();
    const USD_TO_NZD = 1.65;

    const mergedUsers = new Map<string, ServerUserAccountState>();
    for (const u of Object.values(state.users)) {
      mergedUsers.set(u.uid, u);
    }

    const authExtrasByUid = new Map<
      string,
      { email?: string; displayName?: string; registeredAt?: string; lastLoginAt?: string; adminClaim?: boolean }
    >();
    for (const au of params?.authUsers || []) {
      authExtrasByUid.set(au.uid, au);
      if (!mergedUsers.has(au.uid)) {
        mergedUsers.set(au.uid, {
          uid: au.uid,
          email: au.email,
          displayName: au.displayName,
          registeredAt: au.registeredAt || new Date().toISOString(),
          lastLoginAt: au.lastLoginAt || au.registeredAt || new Date().toISOString(),
          accountStatus: 'active',
          subscriptionTier: 'free_trial',
          subscriptionStatus: 'free',
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          currentPeriodEnd: null,
          ownedCaseIds: [],
          businessSummaries: {},
          monthlyUsage: {},
          updatedAt: au.lastLoginAt || au.registeredAt || new Date().toISOString(),
        });
      }
    }

    const tierCounts: Record<CanonicalTierId, number> = {
      free_trial: 0,
      starter_monthly: 0,
      growth_monthly: 0,
      business_plus_monthly: 0,
    };

    let totalRegisteredBusinesses = 0;
    let totalDemoCases = 0;
    let activeUsers = 0;
    let inactiveUsers = 0;
    let suspendedUsers = 0;
    let monthlyAiRequests = 0;
    let monthlyTokens = 0;
    let monthlyCostUsd = 0;
    let estimatedMonthlyMrrNzd = 0;

    const users = Array.from(mergedUsers.values()).map((u) => {
      const authExtra = authExtrasByUid.get(u.uid);
      const email = u.email || authExtra?.email || 'No email recorded';
      const displayName =
        u.displayName ||
        authExtra?.displayName ||
        (email.includes('@') ? email.split('@')[0] : 'Workspace Owner');
      const registeredAt = authExtra?.registeredAt || u.registeredAt || u.updatedAt;
      const lastLoginAt = authExtra?.lastLoginAt || u.lastLoginAt || u.updatedAt;
      const effectivePlan = resolveEffectivePlan(u);
      const lifecycleStatus = resolveAccountLifecycleStatus({
        ...u,
        lastLoginAt,
      });

      tierCounts[effectivePlan.tierId] += 1;
      if (effectivePlan.tierId !== 'free_trial') {
        estimatedMonthlyMrrNzd += effectivePlan.priceMonthlyNzd;
      }

      if (lifecycleStatus === 'suspended') suspendedUsers += 1;
      else if (lifecycleStatus === 'inactive') inactiveUsers += 1;
      else activeUsers += 1;

      const counters = u.monthlyUsage?.[monthKey] || createEmptyMonthlyCounters();
      monthlyAiRequests += counters.requestCount || 0;
      monthlyTokens += counters.totalTokens || 0;
      monthlyCostUsd += counters.estimatedCostUsd || 0;

      // Merge safe business summaries from local store + optional Admin Firestore projection
      const bizMap = new Map<string, ServerBusinessSummary>();
      for (const b of Object.values(u.businessSummaries || {})) {
        bizMap.set(b.caseId, b);
      }
      for (const b of params?.businessesByUid?.[u.uid] || []) {
        bizMap.set(b.caseId, b);
      }
      for (const cid of u.ownedCaseIds || []) {
        if (!bizMap.has(cid)) {
          bizMap.set(cid, {
            caseId: cid,
            name: cid === 'case-demo-msp-nz' ? 'Sample Demo Business' : 'Saved Business Workspace',
            industry: cid === 'case-demo-msp-nz' ? 'IT & Managed Services' : 'Pending sync',
            country: 'New Zealand',
            currency: 'NZD',
            isDemonstrationCase: cid === 'case-demo-msp-nz',
            updatedAt: u.updatedAt,
          });
        }
      }

      const businesses = Array.from(bizMap.values()).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
      const nonDemoCount = businesses.filter((b) => !b.isDemonstrationCase && b.caseId !== 'case-demo-msp-nz').length;
      const demoCount = businesses.length - nonDemoCount;
      totalRegisteredBusinesses += nonDemoCount;
      totalDemoCases += demoCount;

      return {
        uid: u.uid,
        displayName,
        email,
        registeredAt,
        lastLoginAt,
        accountStatus: lifecycleStatus,
        statusReason: u.statusReason,
        planTierId: effectivePlan.tierId,
        planName: effectivePlan.planName,
        subscriptionStatus: u.subscriptionStatus || 'free',
        isAdmin: Boolean(authExtra?.adminClaim || isAdminEmail(email)),
        used: {
          coachMessages: counters.coachMessages,
          documentAudits: counters.documentAudits,
          recommendations: counters.recommendations,
        },
        limits: {
          maxCustomCases: effectivePlan.maxCustomCases,
          coachMessagesPerMonth: effectivePlan.coachMessagesPerMonth,
          documentAuditsPerMonth: effectivePlan.documentAuditsPerMonth,
          recommendationsPerMonth: effectivePlan.recommendationsPerMonth,
        },
        remaining: {
          coachMessages: Math.max(0, effectivePlan.coachMessagesPerMonth - counters.coachMessages),
          documentAudits: Math.max(0, effectivePlan.documentAuditsPerMonth - counters.documentAudits),
          recommendations: Math.max(0, effectivePlan.recommendationsPerMonth - counters.recommendations),
        },
        tokenUsage: {
          totalTokens: counters.totalTokens,
          estimatedCostNzd: Number((counters.estimatedCostUsd * USD_TO_NZD).toFixed(4)),
          requestCount: counters.requestCount,
        },
        businessCount: nonDemoCount,
        businesses,
      };
    });

    users.sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));

    const userLookup = new Map(users.map((u) => [u.uid, u]));
    const feedback = (state.pilotFeedback || []).map((f) => {
      const owner = userLookup.get(f.uid);
      const matchedBiz = f.caseId ? owner?.businesses.find((b) => b.caseId === f.caseId) : undefined;
      return {
        id: f.id,
        uid: f.uid,
        email: f.email || owner?.email,
        userName: f.userName || owner?.displayName,
        businessName: f.businessName || matchedBiz?.name,
        caseId: f.caseId,
        area: f.area,
        rating: f.rating,
        comment: f.comment,
        status: (f.status || 'new') as AdminFeedbackStatus,
        reviewedBy: f.reviewedBy,
        reviewedAt: f.reviewedAt,
        createdAt: f.createdAt,
      };
    });

    const openFeedbackCount = feedback.filter((f) => f.status === 'new').length;

    return {
      monthKey,
      privacyNotice:
        'Protected Mode: Customer financial documents, ledgers, and private AI coaching conversations are excluded from administrator views.',
      totals: {
        totalUsers: users.length,
        totalRegisteredBusinesses,
        totalDemoCases,
        activeUsers,
        inactiveUsers,
        suspendedUsers,
        totalFeedbackCount: feedback.length,
        openFeedbackCount,
        monthlyAiRequests,
        monthlyTokens,
        monthlyAiCostNzd: Number((monthlyCostUsd * USD_TO_NZD).toFixed(4)),
        estimatedMonthlyMrrNzd,
        tierCounts,
      },
      users,
      feedback,
      auditLogs: state.adminAuditLogs || [],
    };
  }

  buildAdminMetricsSummary() {
    const state = this.load();
    const monthKey = getCurrentMonthKey();
    const USD_TO_NZD = 1.65;

    const users = Object.values(state.users);
    const tierCounts: Record<CanonicalTierId, number> = {
      free_trial: 0,
      starter_monthly: 0,
      growth_monthly: 0,
      business_plus_monthly: 0,
    };

    let estimatedMonthlyMrrNzd = 0;
    let totalRequests = 0;
    let totalTokens = 0;
    let totalEstimatedCostUsd = 0;
    let pastDueAccounts = 0;

    for (const u of users) {
      const effectivePlan = resolveEffectivePlan(u);
      tierCounts[effectivePlan.tierId] += 1;
      if (effectivePlan.tierId !== 'free_trial') {
        estimatedMonthlyMrrNzd += effectivePlan.priceMonthlyNzd;
      }
      if (u.subscriptionStatus === 'past_due') {
        pastDueAccounts += 1;
      }
      const m = u.monthlyUsage?.[monthKey];
      if (m) {
        totalRequests += m.requestCount || 0;
        totalTokens += m.totalTokens || 0;
        totalEstimatedCostUsd += m.estimatedCostUsd || 0;
      }
    }

    const totalEstimatedCostNzd = Number((totalEstimatedCostUsd * USD_TO_NZD).toFixed(4));
    const targetMrrNzd = 3000;

    return {
      monthKey,
      totalRegisteredAccounts: users.length,
      tierCounts,
      pastDueAccounts,
      estimatedMonthlyMrrNzd,
      targetMrrNzd,
      targetProgressPct: Math.min(100, Math.round((estimatedMonthlyMrrNzd / targetMrrNzd) * 100)),
      monthlyAiUsage: {
        totalRequests,
        totalTokens,
        estimatedCostUsd: Number(totalEstimatedCostUsd.toFixed(4)),
        estimatedCostNzd: totalEstimatedCostNzd,
        estimatedGrossMarginNzd: Number((estimatedMonthlyMrrNzd - totalEstimatedCostNzd).toFixed(2)),
      },
    };
  }
}
