import React from 'react';
import {
  Activity, ArrowRight, Bell, Bot, BriefcaseBusiness, CalendarDays,
  ChartNoAxesCombined, CheckCircle2, CircleAlert, ClipboardList,
  Coins, FileText, Handshake, Lightbulb, Users, Wallet
} from 'lucide-react';
import type { CaseRecord } from '../types/bizpulse';

interface WorkspaceHomeProps {
  caseRecord: CaseRecord;
  onNavigate: (tab: string) => void;
  onOpenCoach: () => void;
}

const money = (value: number | null | undefined, currency: string) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not entered';
  return new Intl.NumberFormat('en-NZ', {
    style: 'currency', currency: currency || 'NZD', maximumFractionDigits: 0
  }).format(value);
};

const Panel: React.FC<React.PropsWithChildren<{ className?: string }>> = ({ children, className = '' }) => (
  <section className={`rounded-2xl border border-[#D8E4F8] border-t-4 border-t-[#0F52BA] bg-white shadow-[0_5px_20px_rgba(15,82,186,0.06)] ${className}`}>
    {children}
  </section>
);

export const WorkspaceHome: React.FC<WorkspaceHomeProps> = ({ caseRecord, onNavigate, onOpenCoach }) => {
  const profile = caseRecord.profile;
  const health = caseRecord.overallHealth;
  const financials = caseRecord.financials;
  const contacts = caseRecord.crmContacts || [];
  const actions = (caseRecord.actionPlan || []).filter((item) => !item.completed && item.status !== 'completed');
  const priorities = health?.topThreePriorities || [];
  const healthScore = health?.overallScore;
  const healthLabel = healthScore === null || healthScore === undefined
    ? 'Assessment pending'
    : (health?.overallRating || 'Assessment recorded');
  const cashLabel = financials?.cashInBank === null || financials?.cashInBank === undefined
    ? 'Not entered'
    : money(financials.cashInBank, profile.currency);
  const customerCount = financials?.customerCount ?? (contacts.length ? contacts.length : null);
  const profitOpportunities = caseRecord.recommendations?.profitOpportunities;
  const opportunityCount = Array.isArray(profitOpportunities) ? profitOpportunities.length : null;

  const notifications = [
    ...(priorities.length ? [{
      tone: 'orange', title: `Business health: ${priorities[0].title}`,
      detail: priorities[0].recommendedFocus || priorities[0].rationale
    }] : []),
    ...(financials?.overdueReceivables && financials.overdueReceivables > 0 ? [{
      tone: 'orange', title: 'Overdue customer payments recorded',
      detail: `Recorded overdue receivables: ${money(financials.overdueReceivables, profile.currency)}`
    }] : []),
    ...(actions.length ? [{
      tone: 'blue', title: `${actions.length} action plan item${actions.length === 1 ? '' : 's'} still open`,
      detail: actions[0].action
    }] : []),
    ...(!health ? [{
      tone: 'blue', title: 'Complete your business health assessment',
      detail: 'Build an evidence-based picture of what is working and what needs attention.'
    }] : [])
  ].slice(0, 3);

  const metrics = [
    {
      label: 'Business health',
      value: healthScore === null || healthScore === undefined ? 'Not assessed' : `${healthScore}/100`,
      note: healthLabel,
      icon: Activity, tone: 'blue', tab: 'health'
    },
    {
      label: 'Cash in bank',
      value: cashLabel,
      note: financials?.cashInBank === null || financials?.cashInBank === undefined ? 'Add financial information' : 'Owner-supplied figure',
      icon: Wallet, tone: 'orange', tab: 'cashflow'
    },
    {
      label: 'Customers & contacts',
      value: customerCount === null ? 'Not entered' : String(customerCount),
      note: contacts.length ? `${contacts.length} CRM records saved` : 'Build your customer pipeline',
      icon: Users, tone: 'blue', tab: 'clientmatrix'
    },
    {
      label: 'Growth opportunities',
      value: opportunityCount === null ? 'Not generated' : String(opportunityCount),
      note: opportunityCount === null ? 'Run recommendations to identify opportunities' : opportunityCount > 0 ? 'Identified in your recommendations' : 'No opportunities identified yet',
      icon: ChartNoAxesCombined, tone: 'orange', tab: 'recommendations'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#D8E4F8] border-t-4 border-t-[#0F52BA] shadow-sm">
        <div className="absolute inset-y-0 right-0 w-2/5 bg-gradient-to-l from-[#EAF2FF] to-transparent" />
        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[26px] border-[#F5761A]/15" />
        <div className="absolute right-12 -bottom-24 h-64 w-64 rounded-full border-[18px] border-[#0F52BA]/10" />
        <div className="relative grid gap-6 p-7 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#EDF3FD] px-3 py-1.5 text-sm font-semibold text-[#0F52BA]">
              <BriefcaseBusiness className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /> Your business workspace
            </div>
            <h1 className="text-3xl font-bold leading-tight text-[#071936] sm:text-4xl">
              Welcome back. Let's move your business forward.
            </h1>
            <p className="mt-3 text-lg text-[#475569]">
              A clearer view of <strong className="text-[#0F52BA]">{profile.name || 'your business'}</strong> — and the next steps that matter.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={onOpenCoach} className="inline-flex items-center gap-2 rounded-xl bg-[#F5761A] px-5 py-3 font-bold text-white shadow-sm transition hover:bg-[#E0650D]">
                <Bot className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /> Meet AI Coach <ArrowRight className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} />
              </button>
              <button onClick={() => onNavigate('health')} className="inline-flex items-center gap-2 rounded-xl border border-[#B7CEF7] bg-white px-5 py-3 font-semibold text-[#0F52BA] transition hover:bg-[#EDF3FD]">
                Review business health
              </button>
            </div>
          </div>
          <div className="relative mx-auto flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
            <div className="absolute inset-2 rounded-full border-[14px] border-[#EDF3FD]" />
            <div className="absolute inset-2 rounded-full border-[14px] border-transparent border-t-[#0F52BA] border-r-[#F5761A] rotate-45" />
            <div className="text-center">
              <ChartNoAxesCombined className="mx-auto h-10 w-10 text-[#0F52BA]" />
              <div className="mt-1 text-sm font-bold text-[#071936]">Your next move</div>
              <div className="text-xs text-[#64748B]">Starts with clarity</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const orange = metric.tone === 'orange';
          return (
            <button key={metric.label} onClick={() => onNavigate(metric.tab)} className="group rounded-2xl border border-[#D8E4F8] border-t-4 border-t-[#0F52BA] bg-white p-5 text-left shadow-[0_5px_20px_rgba(15,82,186,0.05)] transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#475569]">{metric.label}</span>
                <span className={`flex h-14 w-14 items-center justify-center rounded-xl ${orange ? 'bg-[#FFF1E7] text-[#F5761A]' : 'bg-[#EDF3FD] text-[#0F52BA]'}`}>
                  <Icon className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} />
                </span>
              </div>
              <div className="mt-4 text-2xl font-bold tracking-tight text-[#071936]">{metric.value}</div>
              <div className="mt-1 flex items-center justify-between gap-2 text-sm text-[#64748B]">
                <span>{metric.note}</span><ArrowRight className="h-4 w-4 shrink-0 text-[#0F52BA] transition group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <Panel className="p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF3FD] text-[#0F52BA]"><Bell className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} /></span>
              <div>
                <h2 className="text-xl font-bold text-[#071936]">What needs your attention</h2>
                <p className="text-sm text-[#64748B]">Based on information saved in your workspace</p>
              </div>
            </div>
            <span className="rounded-full bg-[#FFF1E7] px-3 py-1 text-sm font-bold text-[#C25107]">{notifications.length} items</span>
          </div>
          <div className="mt-5 divide-y divide-[#E7EEF9]">
            {notifications.length ? notifications.map((item, index) => (
              <div key={`${item.title}-${index}`} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${item.tone === 'orange' ? 'bg-[#FFF1E7] text-[#F5761A]' : 'bg-[#EDF3FD] text-[#0F52BA]'}`}>
                  {item.tone === 'orange' ? <CircleAlert className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /> : <Lightbulb className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} />}
                </span>
                <div className="min-w-0">
                  <div className="font-bold text-[#071936]">{item.title}</div>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#64748B]">{item.detail}</p>
                </div>
              </div>
            )) : (
              <div className="flex items-center gap-3 py-7 text-[#475569]">
                <CheckCircle2 className="h-6 w-6 text-[#0F52BA]" />
                <span>No urgent items are currently identified from the information saved.</span>
              </div>
            )}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="bg-[#0A2E6E] p-6 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/10"><Bot className="h-7 w-7 text-[#F5761A]" /></span>
              <div>
                <h2 className="text-2xl font-bold">AI Coach</h2>
                <p className="text-sm text-[#DCE8FC]">Your practical business thinking partner</p>
              </div>
            </div>
            <p className="mt-5 max-w-md text-lg font-semibold leading-relaxed">Have a challenge, a decision to make, or an opportunity to explore?</p>
            <button onClick={onOpenCoach} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F5761A] px-5 py-3 font-bold text-white transition hover:bg-[#E0650D]">
              Start a conversation <ArrowRight className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 p-5">
            <button onClick={() => onNavigate('health')} className="flex items-center gap-2 rounded-xl bg-[#EDF3FD] p-3 text-left text-sm font-semibold text-[#0F52BA] hover:bg-[#DCE8FC]"><Activity className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /> Run health check</button>
            <button onClick={() => onNavigate('memo')} className="flex items-center gap-2 rounded-xl bg-[#FFF1E7] p-3 text-left text-sm font-semibold text-[#C25107] hover:bg-[#FFE2CF]"><FileText className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /> View reports</button>
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF1E7] text-[#F5761A]"><ClipboardList className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} /></span>
            <div><h2 className="text-xl font-bold text-[#071936]">Your next actions</h2><p className="text-sm text-[#64748B]">Keep momentum with practical steps</p></div>
          </div>
          <div className="mt-5 space-y-3">
            {actions.length ? actions.slice(0, 3).map((action) => (
              <button key={action.id} onClick={() => onNavigate('roadmap')} className="flex w-full items-start gap-3 rounded-xl border border-[#E7EEF9] p-3 text-left hover:border-[#6495ED] hover:bg-[#F8FBFF]">
                <span className="mt-0.5 h-2.5 w-2.5 rounded-full bg-[#F5761A]" />
                <span className="min-w-0 flex-1"><span className="block font-semibold text-[#071936]">{action.action}</span><span className="mt-1 block text-sm text-[#64748B]">{action.timeframe} · {action.accountableRole}</span></span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#0F52BA]" />
              </button>
            )) : (
              <p className="rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#64748B]">Your action plan will appear here once recommendations or actions have been saved.</p>
            )}
          </div>
          <button onClick={() => onNavigate('roadmap')} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#0F52BA] hover:underline">Open action plan <ArrowRight className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} strokeWidth={2.8} /></button>
        </Panel>

        <Panel className="p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF3FD] text-[#0F52BA]"><CalendarDays className="h-8 w-8" strokeWidth={2.8} strokeWidth={2.8} /></span>
            <div><h2 className="text-xl font-bold text-[#071936]">Your business toolkit</h2><p className="text-sm text-[#64748B]">Go straight to the area you need</p></div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[
              { label: 'Business essentials', tab: 'essentials', icon: BriefcaseBusiness },
              { label: 'Cash flow', tab: 'cashflow', icon: Coins },
              { label: 'Customers & CRM', tab: 'clientmatrix', icon: Handshake },
              { label: 'ROI & break-even', tab: 'options', icon: ChartNoAxesCombined }
            ].map((item) => {
              const Icon = item.icon;
              return <button key={item.tab} onClick={() => onNavigate(item.tab)} className="flex min-h-24 flex-col items-start justify-between rounded-xl border border-[#D8E4F8] bg-white p-4 text-left transition hover:border-[#6495ED] hover:bg-[#F8FBFF]"><Icon className="h-6 w-6 text-[#0F52BA]" /><span className="mt-3 font-bold text-[#071936]">{item.label}</span></button>;
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
};
