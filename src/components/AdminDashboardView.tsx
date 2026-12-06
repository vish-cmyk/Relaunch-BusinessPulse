import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Users,
  Building2,
  Activity,
  MessageSquare,
  Download,
  Search,
  RefreshCw,
  FileLock2,
  ClipboardList,
  AlertTriangle,
  Star,
  CheckCircle2,
  Ban,
  Clock,
} from 'lucide-react';
import {
  AccountLifecycleStatus,
  AdminFeedbackStatus,
  AdminOverviewResponse,
  AdminUserSummary,
} from '../types/bizpulse';
import { apiFetchWithAuth, getAuthHeaders } from '../services/firebase';
import { UserSecuritySection } from './UserSecuritySection';
import { MfaStatusSummary } from '../types/bizpulse';

interface AdminDashboardViewProps {
  currentUserUid?: string;
  currentUserEmail?: string | null;
  onClose?: () => void;
}

type AdminSubTab = 'accounts' | 'feedback' | 'audit';

const STATUS_BADGE_MAP: Record<AccountLifecycleStatus, string> = {
  active: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]',
  inactive: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  suspended: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

const FEEDBACK_BADGE_MAP: Record<AdminFeedbackStatus, string> = {
  new: 'bg-[#EDF3FD] text-[#0F52BA] border-[#B7CEF7]',
  reviewed: 'bg-[#FFF4EC] text-[#C25107] border-[#F5C5A3]',
  planned: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  resolved: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]',
};

const formatDateShort = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUserUid,
  currentUserEmail,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<AdminSubTab>('accounts');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [feedbackFilter, setFeedbackFilter] = useState<string>('all');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [updatingFeedbackId, setUpdatingFeedbackId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [adminMfaStatus, setAdminMfaStatus] = useState<MfaStatusSummary | null>(null);
  const [adminMfaChecking, setAdminMfaChecking] = useState(true);
  const [adminMfaAssertion, setAdminMfaAssertion] = useState<string | null>(null);
  const [adminMfaCode, setAdminMfaCode] = useState('');
  const [adminMfaSubmitting, setAdminMfaSubmitting] = useState(false);
  const [adminMfaError, setAdminMfaError] = useState<string | null>(null);

  const checkAdminMfaStatus = useCallback(async () => {
    setAdminMfaChecking(true);
    setAdminMfaError(null);
    try {
      const { data } = await apiFetchWithAuth<{ mfa?: MfaStatusSummary }>('/api/account/mfa/status', { method: 'GET' });
      setAdminMfaStatus(data.mfa || null);
    } catch (err: any) {
      setAdminMfaError(err?.message || 'Unable to check administrator security status.');
      setAdminMfaStatus(null);
    } finally {
      setAdminMfaChecking(false);
    }
  }, []);

  const handleAdminMfaChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminMfaSubmitting || !adminMfaCode.trim()) return;
    setAdminMfaSubmitting(true);
    setAdminMfaError(null);
    try {
      const { data } = await apiFetchWithAuth<{ mfaAssertion?: string; mfa?: MfaStatusSummary }>('/api/account/mfa/challenge', {
        method: 'POST',
        body: { code: adminMfaCode.trim() },
      });
      if (!data.mfaAssertion) throw new Error('The server did not issue an administrator verification session.');
      setAdminMfaAssertion(data.mfaAssertion);
      if (data.mfa) setAdminMfaStatus(data.mfa);
      setAdminMfaCode('');
    } catch (err: any) {
      setAdminMfaError(err?.message || 'Administrator verification failed.');
    } finally {
      setAdminMfaSubmitting(false);
    }
  };

  const handleAdminMfaAssertion = (assertion: string) => {
    setAdminMfaAssertion(assertion);
    setAdminMfaStatus((current) => ({
      mfaEnabled: true,
      pendingSetup: false,
      method: 'totp',
      recoveryCodesRemaining: current?.recoveryCodesRemaining ?? 8,
      isAdmin: true,
      mfaRequiredForAdmin: true,
      mfaVerifiedForSession: true,
    }));
    setAdminMfaError(null);
  };

  const closeAdminDashboard = async () => {
    if (adminMfaAssertion) {
      try {
        await apiFetchWithAuth('/api/account/mfa/revoke-session', {
          method: 'POST',
          adminMfaAssertion,
        });
      } catch {
        // The server-side assertion still expires automatically if revocation cannot be reached.
      }
    }
    setAdminMfaAssertion(null);
    onClose?.();
  };

  const loadOverview = useCallback(async (logView = true) => {
    if (!adminMfaAssertion) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiFetchWithAuth<{ overview: AdminOverviewResponse }>(
        `/api/admin/overview?log=${logView ? '1' : '0'}`,
        { method: 'GET', adminMfaAssertion }
      );
      setOverview(data.overview);
    } catch (err: any) {
      if (String(err?.code || '').startsWith('ADMIN_MFA_')) setAdminMfaAssertion(null);
      setError(err?.message || 'Unable to load administrator overview.');
    } finally {
      setLoading(false);
    }
  }, [adminMfaAssertion]);

  useEffect(() => {
    void checkAdminMfaStatus();
  }, [checkAdminMfaStatus]);

  useEffect(() => {
    if (adminMfaAssertion) void loadOverview(true);
  }, [adminMfaAssertion, loadOverview]);

  useEffect(() => {
    if (!adminMfaAssertion) return;
    return () => {
      void apiFetchWithAuth('/api/account/mfa/revoke-session', {
        method: 'POST',
        adminMfaAssertion,
      }).catch(() => {
        // The assertion still has a short server-enforced expiry if revocation is unreachable.
      });
    };
  }, [adminMfaAssertion]);

  const showTempNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  };

  const handleStatusChange = async (user: AdminUserSummary, nextStatus: AccountLifecycleStatus) => {
    if (updatingUid) return;
    setUpdatingUid(user.uid);
    setError(null);
    try {
      await apiFetchWithAuth(`/api/admin/users/${encodeURIComponent(user.uid)}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
        adminMfaAssertion: adminMfaAssertion || undefined,
      });
      await loadOverview(false);
      showTempNotice(`Updated ${user.email} account status to "${nextStatus}".`);
    } catch (err: any) {
      if (String(err?.code || '').startsWith('ADMIN_MFA_')) setAdminMfaAssertion(null);
      setError(err?.message || 'Failed to update customer account status.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleFeedbackStatusChange = async (feedbackId: string, status: AdminFeedbackStatus) => {
    if (updatingFeedbackId) return;
    setUpdatingFeedbackId(feedbackId);
    setError(null);
    try {
      await apiFetchWithAuth(`/api/admin/feedback/${encodeURIComponent(feedbackId)}/status`, {
        method: 'PATCH',
        body: { status },
        adminMfaAssertion: adminMfaAssertion || undefined,
      });
      await loadOverview(false);
      showTempNotice(`Feedback item marked as "${status}".`);
    } catch (err: any) {
      if (String(err?.code || '').startsWith('ADMIN_MFA_')) setAdminMfaAssertion(null);
      setError(err?.message || 'Failed to update feedback status.');
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (planFilter !== 'all') params.set('plan', planFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const headers = await getAuthHeaders(false);
      if (adminMfaAssertion) headers['X-Admin-MFA-Assertion'] = adminMfaAssertion;
      const res = await fetch(`/api/admin/export.csv?${params.toString()}`, {
        method: 'GET',
        headers,
      });
      if (!res.ok) {
        const text = await res.text();
        let payload: any = {};
        try { payload = JSON.parse(text); } catch { /* use plain response below */ }
        if (String(payload?.code || '').startsWith('ADMIN_MFA_')) setAdminMfaAssertion(null);
        throw new Error(payload?.error || text || 'Export failed.');
      }
      const csvBlob = await res.blob();
      const url = URL.createObjectURL(csvBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bizpulse-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadOverview(false);
      showTempNotice('Exported sanitized registration summary CSV.');
    } catch (err: any) {
      if (String(err?.code || '').startsWith('ADMIN_MFA_')) setAdminMfaAssertion(null);
      setError(err?.message || 'Unable to export registration summary.');
    } finally {
      setIsExporting(false);
    }
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.users.filter((u) => {
      if (planFilter !== 'all' && u.planTierId !== planFilter) return false;
      if (statusFilter !== 'all' && u.accountStatus !== statusFilter) return false;
      if (q) {
        const hay = [
          u.displayName,
          u.email,
          u.planName,
          ...u.businesses.map((b) => `${b.name} ${b.industry} ${b.country}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview, searchQuery, planFilter, statusFilter]);

  const filteredFeedback = useMemo(() => {
    if (!overview) return [];
    return overview.feedback.filter((f) => {
      if (feedbackFilter !== 'all' && f.status !== feedbackFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [f.userName, f.email, f.businessName, f.area, f.comment]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview, feedbackFilter, searchQuery]);

  if (adminMfaChecking) return (
    <div className="max-w-3xl mx-auto p-6 bg-white border border-[#0F172A]/12 rounded space-y-3">
      <h2 className="text-xl font-bold text-[#0F172A]">Checking administrator security</h2>
      <p className="text-sm text-[#475569]">BizPulse verifies your account's mandatory authenticator protection before opening governance information.</p>
      {adminMfaError && <p role="alert" className="text-sm text-[#B91C1C]">{adminMfaError}</p>}
      <button type="button" onClick={() => void checkAdminMfaStatus()} className="px-4 py-2 rounded bg-[#0F52BA] text-white text-sm font-semibold">Retry security check</button>
    </div>
  );

  if (!adminMfaStatus) return (
    <div className="max-w-3xl mx-auto p-6 bg-white border border-[#0F172A]/12 rounded space-y-3">
      <h2 className="text-xl font-bold text-[#0F172A]">Administrator security check unavailable</h2>
      <p className="text-sm text-[#475569]">BizPulse could not confirm your MFA status. Administrator information remains locked.</p>
      {adminMfaError && <p role="alert" className="text-sm text-[#B91C1C]">{adminMfaError}</p>}
      <button type="button" onClick={() => void checkAdminMfaStatus()} className="px-4 py-2 rounded bg-[#0F52BA] text-white text-sm font-semibold">Retry security check</button>
    </div>
  );

  if (!adminMfaStatus.mfaEnabled) return (
    <div className="max-w-4xl mx-auto p-5 sm:p-6 bg-white border border-[#0F172A]/12 rounded space-y-4">
      <h2 className="text-xl font-bold text-[#0F172A]">Administrator authenticator setup required</h2>
      <p className="text-sm text-[#475569]">Administrator controls remain locked until you enrol an authenticator and verify the first code. Your recovery codes will be shown once; save them securely.</p>
      {adminMfaError && <p role="alert" className="text-sm text-[#B91C1C]">{adminMfaError}</p>}
      <UserSecuritySection accountStatus="active" isAdmin onAdminMfaAssertion={handleAdminMfaAssertion} />
      <button type="button" onClick={() => void checkAdminMfaStatus()} className="px-4 py-2 rounded bg-[#0F52BA] text-white text-sm font-semibold">Refresh security status</button>
    </div>
  );

  if (!adminMfaAssertion) return (
    <div className="max-w-xl mx-auto p-6 bg-white border border-[#0F172A]/12 rounded space-y-4">
      <div className="flex items-center gap-2 text-[#0F52BA]"><ShieldCheck className="w-5 h-5" /><h2 className="text-xl font-bold text-[#0F172A]">Verify administrator access</h2></div>
      <p className="text-sm text-[#475569]">Enter the current six-digit authenticator code or an unused recovery code. The verification session expires after 15 minutes and is held only in this page's memory.</p>
      <form onSubmit={handleAdminMfaChallenge} className="space-y-3">
        <label className="block text-sm font-semibold text-[#0F172A]" htmlFor="admin-mfa-code">Authenticator or recovery code</label>
        <input id="admin-mfa-code" value={adminMfaCode} onChange={(e) => setAdminMfaCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" className="w-full px-3 py-2.5 border border-[#0F172A]/20 rounded" placeholder="Enter your code" />
        {adminMfaError && <p role="alert" className="text-sm text-[#B91C1C]">{adminMfaError}</p>}
        <button type="submit" disabled={adminMfaSubmitting || !adminMfaCode.trim()} className="px-4 py-2.5 rounded bg-[#0F52BA] text-white text-sm font-semibold disabled:opacity-50">{adminMfaSubmitting ? 'Verifying...' : 'Verify and open dashboard'}</button>
      </form>
      <button type="button" onClick={() => void checkAdminMfaStatus()} className="text-sm text-[#0F52BA] hover:underline">Refresh security status</button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Executive Admin Banner */}
      <div className="bizpulse-hero-gradient text-white rounded border border-[#0F172A]/15 p-6 sm:p-7 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#6495ED] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#F5761A]" />
              <span>Continuum Limited · RELAUNCH Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              BizPulse Administrator Dashboard
            </h1>
            <p className="text-sm text-[#CBD5E1]">
              Role-gated operational oversight for <strong className="text-white">{currentUserEmail}</strong> — active independently of your customer subscription tier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadOverview(true)}
              disabled={loading}
              className="px-4 py-2.5 rounded bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold inline-flex items-center gap-2 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting || !overview}
              className="px-4 py-2.5 rounded bg-[#F5761A] hover:bg-[#E0650D] disabled:opacity-50 text-[#071936] text-sm font-bold uppercase tracking-wider inline-flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Exporting...' : 'Export Summary CSV'}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={() => void closeAdminDashboard()}
                className="px-4 py-2.5 rounded bg-white text-[#0A2E6E] hover:bg-[#EDF3FD] text-sm font-bold transition"
              >
                Back to Workspace
              </button>
            )}
          </div>
        </div>

        {/* Strict Privacy Safeguard Strip */}
        <div className="bg-white/10 border border-white/15 rounded px-4 py-3 flex items-start sm:items-center gap-3 text-sm text-[#E2E8F0]">
          <FileLock2 className="w-5 h-5 text-[#6495ED] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="text-white">Privacy Protection Enforced:</strong> Customer financial documents, ledgers, and private AI coaching conversations are strictly excluded from administrator views and exports by default.
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionNotice && (
        <div className="p-3.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#15803D] flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* KPI Cards */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#0F172A]/12 rounded p-5 space-y-2">
            <div className="flex items-center justify-between text-sm text-[#475569] font-semibold">
              <span>Registered Users</span>
              <Users className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-3xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalUsers}
            </div>
            <div className="text-xs text-[#475569] flex flex-wrap gap-x-2">
              <span className="text-[#15803D] font-semibold">{overview.totals.activeUsers} active</span>
              <span>·</span>
              <span className="text-[#B45309]">{overview.totals.inactiveUsers} inactive</span>
              <span>·</span>
              <span className="text-[#B91C1C]">{overview.totals.suspendedUsers} suspended</span>
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-5 space-y-2">
            <div className="flex items-center justify-between text-sm text-[#475569] font-semibold">
              <span>Registered Businesses</span>
              <Building2 className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-3xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalRegisteredBusinesses}
            </div>
            <div className="text-xs text-[#475569] tabular-nums">
              Plus {overview.totals.totalDemoCases} demo case(s) · F:{overview.totals.tierCounts.free_trial} G:{overview.totals.tierCounts.growth_monthly} B+:{overview.totals.tierCounts.business_plus_monthly}
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-5 space-y-2">
            <div className="flex items-center justify-between text-sm text-[#475569] font-semibold">
              <span>Monthly AI Usage ({overview.monthKey})</span>
              <Activity className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-3xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.monthlyAiRequests.toLocaleString()} calls
            </div>
            <div className="text-xs text-[#475569] tabular-nums">
              {overview.totals.monthlyTokens.toLocaleString()} tokens · Est. NZ${overview.totals.monthlyAiCostNzd.toFixed(2)}
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-5 space-y-2">
            <div className="flex items-center justify-between text-sm text-[#475569] font-semibold">
              <span>Customer Feedback</span>
              <MessageSquare className="w-4 h-4 text-[#F5761A]" />
            </div>
            <div className="text-3xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalFeedbackCount}
            </div>
            <div className="text-xs text-[#475569]">
              <strong className="text-[#0F52BA]">{overview.totals.openFeedbackCount}</strong> awaiting review
            </div>
          </div>
        </div>
      )}

      {/* Sub-Navigation + Search/Filters */}
      <div className="bg-white border border-[#0F172A]/12 rounded overflow-hidden">
        <div className="border-b border-[#0F172A]/10 px-4 sm:px-6 pt-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex items-center gap-5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab('accounts')}
              className={`pb-3.5 text-sm font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition ${
                subTab === 'accounts'
                  ? 'border-[#0F52BA] text-[#0F52BA]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Registrations &amp; Accounts ({overview?.totals.totalUsers ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('feedback')}
              className={`pb-3.5 text-sm font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition ${
                subTab === 'feedback'
                  ? 'border-[#0F52BA] text-[#0F52BA]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Feedback &amp; Suggestions ({overview?.totals.totalFeedbackCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('audit')}
              className={`pb-3.5 text-sm font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                subTab === 'audit'
                  ? 'border-[#0F52BA] text-[#0F52BA]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Audit Log ({overview?.auditLogs.length ?? 0})</span>
            </button>
          </div>

          {subTab !== 'audit' && (
            <div className="flex flex-wrap items-center gap-2.5 pb-3.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search user, email, business, country..."
                  className="pl-9 pr-3.5 py-2 rounded bg-white border border-[#0F172A]/15 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA] w-64 sm:w-72"
                />
              </div>

              {subTab === 'accounts' ? (
                <>
                  <select
                    value={planFilter}
                    onChange={(e) => setPlanFilter(e.target.value)}
                    aria-label="Filter by subscription plan"
                    className="px-3 py-2 rounded bg-white border border-[#0F172A]/15 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                  >
                    <option value="all">All Plans</option>
                    <option value="free_trial">Free Forever</option>
                    <option value="growth_monthly">Growth (NZ$59)</option>
                    <option value="business_plus_monthly">Business Plus (NZ$99)</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by account status"
                    className="px-3 py-2 rounded bg-white border border-[#0F172A]/15 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </>
              ) : (
                <select
                  value={feedbackFilter}
                  onChange={(e) => setFeedbackFilter(e.target.value)}
                  aria-label="Filter by feedback review status"
                  className="px-3 py-2 rounded bg-white border border-[#0F172A]/15 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                >
                  <option value="all">All Feedback</option>
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="planned">Planned</option>
                  <option value="resolved">Resolved</option>
                </select>
              )}
            </div>
          )}
        </div>

        {/* Tab 1: Registrations & Customer Accounts */}
        {subTab === 'accounts' && (
          <div className="overflow-x-auto">
            {loading && !overview ? (
              <div className="p-10 text-center text-sm text-[#475569]">
                Loading registered users and business summaries...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#475569]">
                No registered accounts match your current search or filter criteria.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#0F172A]/10 text-xs font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3.5 px-4">User Name &amp; Email</th>
                    <th className="py-3.5 px-4">Registered / Last Login</th>
                    <th className="py-3.5 px-4">Businesses, Industry &amp; Country</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Account Status</th>
                    <th className="py-3.5 px-4">Monthly AI Usage &amp; Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F172A]/8">
                  {filteredUsers.map((u) => {
                    const isSelf = currentUserUid === u.uid;
                    const customBiz = u.businesses.filter(
                      (b) => !b.isDemonstrationCase && b.caseId !== 'case-demo-msp-nz'
                    );
                    const displayBiz = customBiz.length > 0 ? customBiz : u.businesses;

                    return (
                      <tr key={u.uid} className="hover:bg-[#F8FAFC] align-top">
                        <td className="py-4 px-4 space-y-1">
                          <div className="flex items-center gap-2 font-bold text-[#0F172A]">
                            <span>{u.displayName}</span>
                            {u.isAdmin && (
                              <span className="px-2 py-0.5 rounded bg-[#0A2E6E] text-white text-xs font-mono uppercase">
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="text-xs sm:text-sm text-[#475569]">{u.email}</div>
                        </td>

                        <td className="py-4 px-4 space-y-1 text-xs sm:text-sm text-[#475569] tabular-nums whitespace-nowrap">
                          <div>
                            <span className="text-xs uppercase font-semibold text-[#0F172A]/65">Reg: </span>
                            {formatDateShort(u.registeredAt)}
                          </div>
                          <div>
                            <span className="text-xs uppercase font-semibold text-[#0F172A]/65">Last: </span>
                            {formatDateTime(u.lastLoginAt)}
                          </div>
                        </td>

                        <td className="py-4 px-4 space-y-2 max-w-xs">
                          {displayBiz.length === 0 ? (
                            <span className="text-[#475569] italic text-xs sm:text-sm">No businesses saved yet</span>
                          ) : (
                            displayBiz.map((b) => (
                              <div key={b.caseId} className="text-xs sm:text-sm">
                                <strong className="text-[#0F172A] block truncate">
                                  {b.name}
                                  {b.isDemonstrationCase ? ' (Demo)' : ''}
                                </strong>
                                <span className="text-[#475569] text-xs">
                                  {b.industry} · {b.country}
                                </span>
                              </div>
                            ))
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <span className="font-bold text-[#071936] block">{u.planName}</span>
                          <span className="text-xs text-[#475569] capitalize">
                            {u.subscriptionStatus}
                          </span>
                        </td>

                        <td className="py-4 px-4 space-y-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-bold capitalize ${STATUS_BADGE_MAP[u.accountStatus]}`}
                          >
                            {u.accountStatus === 'suspended' ? (
                              <Ban className="w-3.5 h-3.5" />
                            ) : u.accountStatus === 'inactive' ? (
                              <Clock className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>{u.accountStatus}</span>
                          </span>
                          <div>
                            <select
                              value={u.accountStatus}
                              disabled={updatingUid === u.uid}
                              onChange={(e) =>
                                handleStatusChange(u, e.target.value as AccountLifecycleStatus)
                              }
                              aria-label={`Change status for ${u.email}`}
                              className="px-2.5 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                            >
                              <option value="active">Set Active</option>
                              <option value="inactive">Set Inactive</option>
                              <option value="suspended" disabled={isSelf}>
                                {isSelf ? 'Suspended (Blocked on Self)' : 'Set Suspended'}
                              </option>
                            </select>
                          </div>
                        </td>

                        <td className="py-4 px-4 space-y-1 text-xs sm:text-sm font-mono tabular-nums whitespace-nowrap">
                          <div>
                            Coach: <strong>{u.used.coachMessages}</strong>/{u.limits.coachMessagesPerMonth}{' '}
                            <span className="text-[#15803D]">({u.remaining.coachMessages} left)</span>
                          </div>
                          <div>
                            Docs: <strong>{u.used.documentAudits}</strong>/{u.limits.documentAuditsPerMonth}{' '}
                            <span className="text-[#15803D]">({u.remaining.documentAudits} left)</span>
                          </div>
                          <div>
                            Plans: <strong>{u.used.recommendations}</strong>/{u.limits.recommendationsPerMonth}{' '}
                            <span className="text-[#15803D]">({u.remaining.recommendations} left)</span>
                          </div>
                          <div className="text-xs text-[#475569]">
                            {u.tokenUsage.totalTokens.toLocaleString()} tok · NZ${u.tokenUsage.estimatedCostNzd.toFixed(3)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: Customer Feedback & Suggestions */}
        {subTab === 'feedback' && (
          <div className="p-4 sm:p-6 space-y-3">
            {filteredFeedback.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#475569]">
                No customer feedback submissions match your filter yet.
              </div>
            ) : (
              filteredFeedback.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded border border-[#0F172A]/12 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-[#071936]">{item.area}</span>
                      <span className="inline-flex items-center gap-1 text-[#F5761A] font-bold">
                        <Star className="w-4 h-4 fill-current" />
                        <span>{item.rating}/5</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-xs font-bold uppercase ${FEEDBACK_BADGE_MAP[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-[#0F172A] leading-relaxed">
                      {item.comment}
                    </p>
                    <div className="text-xs text-[#475569] flex flex-wrap gap-x-3 gap-y-1">
                      <span>
                        From: <strong className="text-[#0F172A]">{item.userName || item.email || item.uid}</strong>
                        {item.email ? ` (${item.email})` : ''}
                      </span>
                      {item.businessName && <span>Business: {item.businessName}</span>}
                      <span>Submitted: {formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <select
                      value={item.status}
                      disabled={updatingFeedbackId === item.id}
                      onChange={(e) =>
                        handleFeedbackStatusChange(item.id, e.target.value as AdminFeedbackStatus)
                      }
                      aria-label={`Review status for feedback ${item.id}`}
                      className="px-3 py-2 rounded bg-white border border-[#0F172A]/15 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="planned">Planned</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Administrator Audit Log */}
        {subTab === 'audit' && (
          <div className="overflow-x-auto">
            {!overview || overview.auditLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#475569]">
                No administrator actions recorded yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#0F172A]/10 text-xs font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3.5 px-4">Timestamp</th>
                    <th className="py-3.5 px-4">Administrator</th>
                    <th className="py-3.5 px-4">Action</th>
                    <th className="py-3.5 px-4">Target</th>
                    <th className="py-3.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F172A]/8">
                  {overview.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {log.adminEmail}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#0F52BA] whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3.5 px-4 text-[#475569] whitespace-nowrap">
                        {log.targetEmail || log.targetUid || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#0F172A]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
