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

  const loadOverview = useCallback(async (logView = true) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiFetchWithAuth<{ overview: AdminOverviewResponse }>(
        `/api/admin/overview?log=${logView ? '1' : '0'}`,
        { method: 'GET' }
      );
      setOverview(data.overview);
    } catch (err: any) {
      setError(err?.message || 'Unable to load administrator overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(true);
  }, [loadOverview]);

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
      });
      await loadOverview(false);
      showTempNotice(`Updated ${user.email} account status to "${nextStatus}".`);
    } catch (err: any) {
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
      });
      await loadOverview(false);
      showTempNotice(`Feedback item marked as "${status}".`);
    } catch (err: any) {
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
      const res = await fetch(`/api/admin/export.csv?${params.toString()}`, {
        method: 'GET',
        headers,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Export failed.');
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

  return (
    <div className="space-y-6">
      {/* Executive Admin Banner */}
      <div className="bizpulse-hero-gradient text-white rounded border border-[#0F172A]/15 p-6 sm:p-7 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#6495ED] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#F5761A]" />
              <span>Continuum Limited · RELAUNCH Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              BizPulse Administrator Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              Role-gated operational oversight for <strong className="text-white">{currentUserEmail}</strong> — active independently of your customer subscription tier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadOverview(true)}
              disabled={loading}
              className="px-3.5 py-2 rounded bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting || !overview}
              className="px-3.5 py-2 rounded bg-[#F5761A] hover:bg-[#E0650D] disabled:opacity-50 text-[#071936] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : 'Export Summary CSV'}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded bg-white text-[#0A2E6E] hover:bg-[#EDF3FD] text-xs font-bold transition"
              >
                Back to Workspace
              </button>
            )}
          </div>
        </div>

        {/* Strict Privacy Safeguard Strip */}
        <div className="bg-white/10 border border-white/15 rounded px-4 py-2.5 flex items-start sm:items-center gap-2.5 text-xs text-[#E2E8F0]">
          <FileLock2 className="w-4 h-4 text-[#6495ED] shrink-0 mt-0.5 sm:mt-0" />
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
          <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#475569] font-semibold">
              <span>Registered Users</span>
              <Users className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalUsers}
            </div>
            <div className="text-[11px] text-[#475569] flex flex-wrap gap-x-2">
              <span className="text-[#15803D] font-semibold">{overview.totals.activeUsers} active</span>
              <span>·</span>
              <span className="text-[#B45309]">{overview.totals.inactiveUsers} inactive</span>
              <span>·</span>
              <span className="text-[#B91C1C]">{overview.totals.suspendedUsers} suspended</span>
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#475569] font-semibold">
              <span>Registered Businesses</span>
              <Building2 className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalRegisteredBusinesses}
            </div>
            <div className="text-[11px] text-[#475569] tabular-nums">
              Plus {overview.totals.totalDemoCases} demo sandbox case(s) · Plans: F:{overview.totals.tierCounts.free_trial} S:{overview.totals.tierCounts.starter_monthly} G:{overview.totals.tierCounts.growth_monthly} B+:{overview.totals.tierCounts.business_plus_monthly}
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#475569] font-semibold">
              <span>Monthly AI Usage ({overview.monthKey})</span>
              <Activity className="w-4 h-4 text-[#0F52BA]" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.monthlyAiRequests.toLocaleString()} calls
            </div>
            <div className="text-[11px] text-[#475569] tabular-nums">
              {overview.totals.monthlyTokens.toLocaleString()} tokens · Est. NZ${overview.totals.monthlyAiCostNzd.toFixed(2)}
            </div>
          </div>

          <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#475569] font-semibold">
              <span>Customer Feedback</span>
              <MessageSquare className="w-4 h-4 text-[#F5761A]" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#071936] tabular-nums">
              {overview.totals.totalFeedbackCount}
            </div>
            <div className="text-[11px] text-[#475569]">
              <strong className="text-[#0F52BA]">{overview.totals.openFeedbackCount}</strong> awaiting review
            </div>
          </div>
        </div>
      )}

      {/* Sub-Navigation + Search/Filters */}
      <div className="bg-white border border-[#0F172A]/12 rounded overflow-hidden">
        <div className="border-b border-[#0F172A]/10 px-4 sm:px-6 pt-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex items-center gap-4 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab('accounts')}
              className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition ${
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
              className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition ${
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
              className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                subTab === 'audit'
                  ? 'border-[#0F52BA] text-[#0F52BA]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Audit Log ({overview?.auditLogs.length ?? 0})</span>
            </button>
          </div>

          {subTab !== 'audit' && (
            <div className="flex flex-wrap items-center gap-2 pb-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search user, email, business, country..."
                  className="pl-8 pr-3 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F52BA] w-60 sm:w-64"
                />
              </div>

              {subTab === 'accounts' ? (
                <>
                  <select
                    value={planFilter}
                    onChange={(e) => setPlanFilter(e.target.value)}
                    aria-label="Filter by subscription plan"
                    className="px-2.5 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                  >
                    <option value="all">All Plans</option>
                    <option value="free_trial">Free Forever</option>
                    <option value="starter_monthly">Starter (NZ$29)</option>
                    <option value="growth_monthly">Growth (NZ$59)</option>
                    <option value="business_plus_monthly">Business Plus (NZ$99)</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by account status"
                    className="px-2.5 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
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
                  className="px-2.5 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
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
              <div className="p-10 text-center text-xs text-[#475569]">
                Loading registered users and business summaries...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#475569]">
                No registered accounts match your current search or filter criteria.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#0F172A]/10 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">User Name &amp; Email</th>
                    <th className="py-3 px-4">Registered / Last Login</th>
                    <th className="py-3 px-4">Businesses, Industry &amp; Country</th>
                    <th className="py-3 px-4">Plan</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4">Monthly AI Usage &amp; Remaining</th>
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
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                            <span>{u.displayName}</span>
                            {u.isAdmin && (
                              <span className="px-1.5 py-0.5 rounded bg-[#0A2E6E] text-white text-[10px] font-mono uppercase">
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="text-[#475569]">{u.email}</div>
                        </td>

                        <td className="py-3.5 px-4 space-y-1 text-[#475569] tabular-nums whitespace-nowrap">
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-[#0F172A]/60">Reg: </span>
                            {formatDateShort(u.registeredAt)}
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-[#0F172A]/60">Last: </span>
                            {formatDateTime(u.lastLoginAt)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 space-y-1.5 max-w-xs">
                          {displayBiz.length === 0 ? (
                            <span className="text-[#475569] italic">No businesses saved yet</span>
                          ) : (
                            displayBiz.map((b) => (
                              <div key={b.caseId} className="text-[11px]">
                                <strong className="text-[#0F172A] block truncate">
                                  {b.name}
                                  {b.isDemonstrationCase ? ' (Demo)' : ''}
                                </strong>
                                <span className="text-[#475569]">
                                  {b.industry} · {b.country}
                                </span>
                              </div>
                            ))
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-bold text-[#071936] block">{u.planName}</span>
                          <span className="text-[11px] text-[#475569] capitalize">
                            {u.subscriptionStatus}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 space-y-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold capitalize ${STATUS_BADGE_MAP[u.accountStatus]}`}
                          >
                            {u.accountStatus === 'suspended' ? (
                              <Ban className="w-3 h-3" />
                            ) : u.accountStatus === 'inactive' ? (
                              <Clock className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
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
                              className="px-2 py-1 rounded bg-white border border-[#0F172A]/15 text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
                            >
                              <option value="active">Set Active</option>
                              <option value="inactive">Set Inactive</option>
                              <option value="suspended" disabled={isSelf}>
                                {isSelf ? 'Suspended (Blocked on Self)' : 'Set Suspended'}
                              </option>
                            </select>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 space-y-1 text-[11px] font-mono tabular-nums whitespace-nowrap">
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
                          <div className="text-[#475569]">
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
              <div className="py-8 text-center text-xs text-[#475569]">
                No customer feedback submissions match your filter yet.
              </div>
            ) : (
              filteredFeedback.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded border border-[#0F172A]/12 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#071936]">{item.area}</span>
                      <span className="inline-flex items-center gap-0.5 text-[#F5761A] font-bold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{item.rating}/5</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${FEEDBACK_BADGE_MAP[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#0F172A] leading-relaxed">
                      {item.comment}
                    </p>
                    <div className="text-[11px] text-[#475569] flex flex-wrap gap-x-3 gap-y-1">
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
                      className="px-2.5 py-1.5 rounded bg-white border border-[#0F172A]/15 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F52BA]"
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
              <div className="p-10 text-center text-xs text-[#475569]">
                No administrator actions recorded yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#0F172A]/10 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F172A]/8">
                  {overview.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {log.adminEmail}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#0F52BA] whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                        {log.targetEmail || log.targetUid || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#0F172A]">{log.details}</td>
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
