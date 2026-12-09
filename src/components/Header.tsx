import React, { useState, useRef, useEffect } from 'react';
import {
  Building2,
  DollarSign,
  Bot,
  Sparkles,
  BarChart3,
  Activity,
  FileText,
  Download,
  Calendar,
  TrendingUp,
  LogOut,
  FileSpreadsheet,
  Users,
  Crown,
  Compass,
  ShieldAlert,
  ChevronDown,
  Menu,
  X,
  Zap,
  MessageSquarePlus,
  ShieldCheck,
  BookOpen,
  UserRound,
} from 'lucide-react';
import {
  AccountUsageSummary,
  BusinessProfile,
  OverallHealthAssessment,
  SubscriptionTier,
} from '../types/bizpulse';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeProfile: BusinessProfile;
  overallHealth: OverallHealthAssessment | null;
  subscriptionTier?: SubscriptionTier;
  accountUsage?: AccountUsageSummary | null;
  isUnlocked?: boolean;
  userEmail?: string | null;
  userDisplayName?: string | null;
  howToUseOpen?: boolean;
  onToggleHowToUse?: () => void;
  onOpenCoachModal: () => void;
  onOpenExportModal: () => void;
  onOpenCheckoutModal?: () => void;
  onOpenFeedbackModal?: () => void;
  onSignOut?: () => void;
}

const CORE_TABS = [
  { id: 'essentials', label: '1. Profile', icon: Building2 },
  { id: 'health', label: '2. Health', icon: Activity },
  { id: 'documents', label: '3. Docs', icon: FileSpreadsheet },
  { id: 'recommendations', label: '4. Coaching', icon: Sparkles },
  { id: 'roadmap', label: '5. Action Plan', icon: Calendar },
  { id: 'memo', label: 'Executive Report', icon: FileText },
];

const TOOL_TABS = [
  {
    id: 'cashflow',
    label: 'Cash Flow & Ledger',
    description: '16-field working capital ledger, liquidity & debtor simulator',
    icon: DollarSign,
  },
  {
    id: 'clientmatrix',
    label: 'CRM & Clients',
    description: 'Pipeline contacts, concentration risk & outreach scripts',
    icon: Users,
  },
  {
    id: 'options',
    label: 'ROI & Options',
    description: 'Break-even payback & sensitivity modeling',
    icon: BarChart3,
  },
  {
    id: 'dashboard',
    label: 'Scoreboard & KPIs',
    description: 'Measure improvement, KPI tracker & weekly/monthly continuity',
    icon: TrendingUp,
  },
  {
    id: 'sprint',
    label: '7-Day Sprint & Templates',
    description: 'Collections email/SMS scripts & immediate 7-day execution checklist',
    icon: Zap,
  },
  {
    id: 'growthroadmap',
    label: 'Growth Roadmap',
    description: 'Staged capability milestones across business maturity',
    icon: Compass,
  },
];

const ADVISORY_TABS = [
  { id: 'challengeme', label: 'Challenge Me', icon: ShieldAlert },
  { id: 'aicoach', label: 'Coach AI', icon: Bot },
];

const ALL_TABS = [...CORE_TABS, ...TOOL_TABS, ...ADVISORY_TABS];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  activeProfile,
  overallHealth,
  subscriptionTier = 'free_trial',
  accountUsage,
  isUnlocked,
  userEmail,
  userDisplayName,
  howToUseOpen = false,
  onToggleHowToUse,
  onOpenCoachModal,
  onOpenExportModal,
  onOpenCheckoutModal,
  onOpenFeedbackModal,
  onSignOut,
}) => {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const toolsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(event.target as Node)) {
        setToolsOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setToolsOpen(false);
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const getHealthBadgeStyle = (score: number | null) => {
    if (score === null) return 'bg-[#F8FAFC] text-[#475569] border-[#0F172A]/15';
    if (score >= 72) return 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]';
    if (score >= 45) return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
    return 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
  };

  const resolvedTier = accountUsage?.subscription?.tierId || subscriptionTier;
  const isPilotMode =
    accountUsage?.subscription?.stripeConfigured === false ||
    accountUsage?.subscription?.pilotMode === true;

  const tierLabel =
    resolvedTier === 'business_plus_monthly' || resolvedTier === 'founding_monthly'
      ? 'Business Plus'
      : resolvedTier === 'growth_monthly'
      ? 'Growth Plan'
      : isPilotMode
      ? 'Pilot Access'
      : resolvedTier === 'starter_monthly' || resolvedTier === 'essential_monthly' || isUnlocked
      ? 'Member Plan'
      : 'Free Forever';

  const remainingCoach = accountUsage?.remaining?.coachMessages;
  const isAdmin = Boolean(
    accountUsage?.subscription?.isAdmin ||
      (userEmail && userEmail.trim().toLowerCase() === 'vish@relaunch.co.nz')
  );
  const activeTool = TOOL_TABS.find((t) => t.id === activeTab);
  const activeTabInfo = ALL_TABS.find((t) => t.id === activeTab);

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setToolsOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white print:hidden">
      {/* Top Architectural Header Bar (shared brand lockup with public landing page) */}
      <div className="bg-white text-[#0F172A] border-b border-[#0F172A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[72px] py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Lockup */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded bg-[#0A2E6E] flex items-center justify-center text-white font-bold text-base shrink-0 border-b-2 border-[#F5761A]">
              BP
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className="font-bold text-xl text-[#0F172A] tracking-tight leading-none whitespace-nowrap"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                BizPulse
              </span>
              <span className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#0F52BA] leading-none mt-1 whitespace-nowrap">
                RELAUNCH
              </span>
            </div>
          </div>

          {/* Executive Actions (wraps cleanly so Admin & actions are never clipped off-screen) */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleSelectTab('admin')}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded border text-sm font-bold transition whitespace-nowrap shrink-0 shadow-sm ${
                  activeTab === 'admin'
                    ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                    : 'bg-[#F5761A] hover:bg-[#E0650D] text-[#071936] border-[#C25107]/40'
                }`}
                title="Open BizPulse Administrator Dashboard (RELAUNCH / Continuum Limited)"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin</span>
              </button>
            )}

            {overallHealth && (
              <button
                type="button"
                onClick={() => handleSelectTab('health')}
                className={`hidden xl:flex items-center space-x-1.5 px-3.5 py-2 rounded border text-sm whitespace-nowrap shrink-0 transition hover:opacity-90 ${getHealthBadgeStyle(overallHealth.overallScore)}`}
                title="View 12-Capability Business Health Breakdown"
              >
                <span className="opacity-85 font-medium">Health:</span>
                <span className="font-bold font-mono tabular-nums">
                  {overallHealth.overallScore !== null
                    ? `${overallHealth.overallScore}/100`
                    : overallHealth.overallRating}
                </span>
              </button>
            )}

            {onToggleHowToUse && (
              <button
                type="button"
                onClick={onToggleHowToUse}
                aria-pressed={howToUseOpen}
                className={`flex items-center space-x-2 px-3.5 py-2.5 rounded border text-sm font-bold transition whitespace-nowrap shrink-0 ${
                  howToUseOpen
                    ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                    : 'bg-[#EDF3FD] hover:bg-[#DCE8FC] text-[#0A2E6E] border-[#6495ED]/60'
                }`}
                title="Open step-by-step How to use guide (Start, Stop, Skip)"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>How to use</span>
              </button>
            )}

            {onOpenFeedbackModal && (
              <button
                type="button"
                onClick={onOpenFeedbackModal}
                className="hidden sm:flex items-center space-x-2 px-3.5 py-2.5 rounded bg-[#EDF3FD] hover:bg-[#DCE8FC] text-[#0F52BA] border border-[#B7CEF7] text-sm font-semibold transition whitespace-nowrap shrink-0"
                title="Submit pilot usability feedback on any feature"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline">Pilot Feedback</span>
              </button>
            )}

            {onOpenCheckoutModal && (
              <button
                type="button"
                onClick={onOpenCheckoutModal}
                className="hidden sm:flex items-center space-x-2 px-3.5 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD] text-[#0F172A] border border-[#0F172A]/15 text-sm font-semibold transition whitespace-nowrap shrink-0"
                title="View Pilot Allowances, Quotas & Account Ownership"
              >
                <Crown className="w-4 h-4 text-[#0F52BA] shrink-0" />
                <span>{tierLabel}</span>
                {typeof remainingCoach === 'number' && (
                  <span className="hidden md:inline font-mono text-xs text-[#475569] border-l border-[#0F172A]/15 pl-2 tabular-nums">
                    {remainingCoach} AI left
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenExportModal}
              className="flex items-center space-x-2 px-3.5 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD] text-[#0F172A] text-sm font-semibold border border-[#0F172A]/15 transition whitespace-nowrap shrink-0"
              title="Download PDF, Word (.docx), PowerPoint (.pptx), or Scorecard (.csv)"
            >
              <Download className="w-4 h-4 text-[#475569] shrink-0" />
              <span className="hidden sm:inline">Reports</span>
            </button>

            <button
              type="button"
              onClick={onOpenCoachModal}
              className="flex items-center space-x-2 px-4 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white text-sm font-semibold uppercase tracking-wider transition whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#EDF3FD] shrink-0" />
              <span className="hidden sm:inline">Coach AI</span>
              <span className="sm:hidden">Coach AI</span>
            </button>

            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                aria-label="Open account information"
                aria-expanded={accountOpen}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded border border-[#0F172A]/15 bg-white hover:bg-[#EDF3FD] text-[#0F172A] text-sm font-semibold transition"
                title="View account information"
              >
                <UserRound className="w-4 h-4 text-[#0F52BA]" />
                <span className="hidden sm:inline">Account</span>
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-full mt-2 z-50 w-72 max-w-[calc(100vw-2rem)] rounded border border-[#0F172A]/15 bg-white p-4 shadow-lg space-y-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Account holder</p>
                    <p className="mt-1 text-sm font-bold text-[#0F172A]">{userDisplayName || 'Name not provided'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Business</p>
                    <p className="mt-1 text-sm font-semibold text-[#0F172A]">{activeProfile.name || 'Business name not set'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Email</p>
                    <p className="mt-1 break-all text-sm text-[#334155]">{userEmail || 'Not available'}</p>
                  </div>
                  <div className="border-t border-[#0F172A]/10 pt-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F52BA]">{tierLabel}</span>
                    {onSignOut && (
                      <button type="button" onClick={onSignOut} className="text-sm font-semibold text-[#B91C1C] hover:underline">
                        Sign out
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {userEmail && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="hidden md:flex items-center space-x-1.5 px-3.5 py-2.5 rounded bg-white hover:bg-[#FEF2F2] text-[#475569] hover:text-[#B91C1C] text-sm font-medium border border-[#0F172A]/15 transition whitespace-nowrap shrink-0"
                title={`Sign out (${userEmail})`}
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close workspace sections menu' : 'Open workspace sections menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-[#F8FAFC] border border-[#0F172A]/15 text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>Sections</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Structured Navigation Bar (Core Steps + Financial & Tracking Dropdown + Advisory) */}
      <div className="hidden md:block bg-[#F8FAFC] border-b border-[#0F172A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-2 overflow-x-auto whitespace-nowrap py-1 [scrollbar-width:thin]" aria-label="Workspace navigation">
            {CORE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex items-center space-x-2 py-3 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#0F52BA] bg-[#EDF3FD] text-[#0A2E6E] font-bold shadow-sm'
                      : 'border-transparent text-[#334155] hover:border-[#6495ED]/60 hover:bg-white font-medium'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#0F52BA]' : 'text-[#0F172A]/60'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {/* Grouped Dropdown for Financial, CRM, ROI, KPIs, 7-Day Sprint & Growth Roadmap */}
            <div ref={toolsRef} className="relative">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                aria-expanded={toolsOpen}
                className={`flex items-center space-x-2 py-3 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  activeTool
                    ? 'border-[#0F52BA] text-[#0F172A] font-bold'
                    : 'border-transparent text-[#0F172A]/75 hover:text-[#0F172A] font-medium'
                }`}
              >
                <TrendingUp className={`w-4 h-4 ${activeTool ? 'text-[#0F52BA]' : 'text-[#0F172A]/60'}`} />
                <span>{activeTool ? `Tools: ${activeTool.label}` : 'Financial & Tracking'}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${toolsOpen ? 'rotate-180' : ''}`} />
              </button>

              {toolsOpen && (
                <div className="absolute left-0 top-full mt-0.5 w-88 bg-white border border-[#0F172A]/15 rounded shadow-xl py-2 z-50">
                  {TOOL_TABS.map((tool) => {
                    const ToolIcon = tool.icon;
                    const isToolActive = activeTab === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectTab(tool.id)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 transition ${
                          isToolActive
                            ? 'bg-[#EDF3FD] text-[#0F52BA]'
                            : 'hover:bg-[#F8FAFC] text-[#0F172A]'
                        }`}
                      >
                        <ToolIcon
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isToolActive ? 'text-[#0F52BA]' : 'text-[#475569]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold leading-tight">{tool.label}</div>
                          <div className="text-xs text-[#475569] leading-snug mt-0.5">
                            {tool.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="h-4 w-px bg-[#0F172A]/15 shrink-0" />

            {ADVISORY_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex items-center space-x-2 py-3 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#0F52BA] text-[#0F172A] font-bold'
                      : 'border-transparent text-[#0F172A]/75 hover:text-[#0F172A] font-medium'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#0F52BA]' : 'text-[#0F172A]/60'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {isAdmin && (
              <>
                <div className="h-4 w-px bg-[#0F172A]/15 shrink-0" />
                <button
                  type="button"
                  onClick={() => handleSelectTab('admin')}
                  className={`flex items-center space-x-2 py-3 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    activeTab === 'admin'
                      ? 'border-[#F5761A] text-[#0A2E6E] font-bold'
                      : 'border-transparent text-[#C25107] hover:text-[#0A2E6E] font-bold'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#F5761A]" />
                  <span>Admin Dashboard</span>
                </button>
              </>
            )}
          </nav>
        </div>
      </div>

      {/* Mobile Compact Current-Tab Strip */}
      <div className="md:hidden bg-[#F8FAFC] border-b border-[#0F172A]/10 px-4 py-2 flex items-center justify-between text-sm">
        <span className="font-semibold text-[#0F172A] truncate">
          {activeTab === 'admin' ? 'Administrator Dashboard' : activeTabInfo?.label || 'Workspace'} ·{' '}
          {activeProfile.name || 'Active Business'}
        </span>
        {onOpenFeedbackModal && (
          <button
            type="button"
            onClick={onOpenFeedbackModal}
            className="text-[#0F52BA] font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Feedback</span>
          </button>
        )}
      </div>

      {/* Mobile Collapsible Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#0F172A]/15 shadow-lg px-4 py-4 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#0F52BA] block">
              Core Diagnostic Workflow
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CORE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 rounded border text-sm font-semibold text-left ${
                      active
                        ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#0F172A]/10'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6495ED]' : 'text-[#0F52BA]'}`} />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#475569] block">
              Financial, Tracking &amp; Execution Tools
            </span>
            <div className="grid grid-cols-1 gap-2">
              {TOOL_TABS.map((tool) => {
                const Icon = tool.icon;
                const active = activeTab === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTab(tool.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded border text-sm font-semibold text-left ${
                      active
                        ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#0F172A]/10'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6495ED]' : 'text-[#0F52BA]'}`} />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#475569] block">
              AI Coach &amp; Account
            </span>
            <div className="grid grid-cols-2 gap-2">
              {ADVISORY_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 rounded border text-sm font-semibold text-left ${
                      active
                        ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#0F172A]/10'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6495ED]' : 'text-[#0F52BA]'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
              {onToggleHowToUse && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleHowToUse();
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded border text-sm font-bold text-left ${
                    howToUseOpen
                      ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                      : 'bg-[#EDF3FD] text-[#0A2E6E] border-[#6495ED]/60'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>How to use</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('admin')}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded border text-sm font-bold text-left ${
                    activeTab === 'admin'
                      ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                      : 'bg-[#F5761A] text-[#071936] border-[#C25107]/40'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Admin Dashboard</span>
                </button>
              )}
              {onOpenCheckoutModal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCheckoutModal();
                  }}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded border border-[#0F172A]/10 bg-[#F8FAFC] text-sm font-semibold text-[#0F172A]"
                >
                  <Crown className="w-4 h-4 text-[#0F52BA]" />
                  <span>{tierLabel}</span>
                </button>
              )}
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded border border-[#FECACA] bg-[#FEF2F2] text-sm font-semibold text-[#B91C1C]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

