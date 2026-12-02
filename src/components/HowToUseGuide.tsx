import React from 'react';
import {
  Play,
  Square,
  SkipForward,
  BookOpen,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Clock,
  X,
} from 'lucide-react';

export interface GuideStage {
  id: string;
  stepNumber: number;
  tabId: string;
  shortLabel: string;
  title: string;
  estimatedTime: string;
  headline: string;
  brief: string;
  checklist: string[];
}

export const BIZPULSE_GUIDE_STAGES: GuideStage[] = [
  {
    id: 'essentials',
    stepNumber: 1,
    tabId: 'essentials',
    shortLabel: '1. Profile',
    title: 'Stage 1 · Profile (Business Essentials)',
    estimatedTime: '~2 min',
    headline: 'Set your business identity, currency, and main objective.',
    brief:
      'Start here so BizPulse understands your exact industry, country, currency, team size, and primary goal. Every health calculation, cash check, and coaching insight automatically adapts to what you save in this stage.',
    checklist: [
      'Enter your business name, industry, and operating country.',
      'Select your reporting currency and approximate turnover band.',
      'Write your main 90-day goal and biggest current concern.',
    ],
  },
  {
    id: 'health',
    stepNumber: 2,
    tabId: 'health',
    shortLabel: '2. Health',
    title: 'Stage 2 · Business Health (12-Capability Assessment)',
    estimatedTime: '~4 min',
    headline: 'Score 12 core capabilities to reveal your 0–100 Health Score.',
    brief:
      'Rate how each area of your business is performing right now—from cash flow and margins to sales, delivery, and team capacity. BizPulse calculates your live Business Health Score and flags the risks needing attention first.',
    checklist: [
      'Answer each capability honestly based on today’s reality.',
      'Add quick notes where numbers or context matter.',
      'Click Recalculate Overall Health to see your 12-area breakdown.',
    ],
  },
  {
    id: 'documents',
    stepNumber: 3,
    tabId: 'documents',
    shortLabel: '3. Docs',
    title: 'Stage 3 · Docs (Financial & Document Audit)',
    estimatedTime: '~2 min',
    headline: 'Upload key financial files for an AI commercial audit—or skip anytime.',
    brief:
      'Upload a P&L, cash-flow summary, balance sheet, or aged receivables file to extract verified margins, cash pressures, and hidden opportunities. If you do not have files handy right now, use Skip to move straight to Coaching.',
    checklist: [
      'Upload CSV, Excel, PDF, or text financial statements.',
      'Review extracted insights and any flagged cash or margin risks.',
      'Run Cross-Document Synthesis when comparing two or more files.',
    ],
  },
  {
    id: 'recommendations',
    stepNumber: 4,
    tabId: 'recommendations',
    shortLabel: '4. Coaching',
    title: 'Stage 4 · Coaching (Priority Recommendations & Plan)',
    estimatedTime: '~2 min',
    headline: 'Turn your diagnostic evidence into 3 clear commercial priorities.',
    brief:
      'Generate your AI-assisted coaching plan combining your Profile, Health Score, and Document findings. You receive 3 priority recommendations, commercial reasoning, and immediate actions you can send straight into your Action Plan.',
    checklist: [
      'Click Generate Recommendations to build your current plan.',
      'Review the Top 3 Priorities and profit opportunities.',
      'Add the strongest actions directly into your 30/60/90-day plan.',
    ],
  },
  {
    id: 'roadmap',
    stepNumber: 5,
    tabId: 'roadmap',
    shortLabel: '5. Action Plan',
    title: 'Stage 5 · 30 / 60 / 90-Day Action Plan',
    estimatedTime: '~3 min',
    headline: 'Assign owners, dates, and track real execution.',
    brief:
      'Convert recommendations into accountable tasks across 30-day, 60-day, and 90-day horizons. Accept or refine actions, set due dates, and mark items complete as your business improves.',
    checklist: [
      'Review proposed actions and mark key priorities Accepted.',
      'Assign an accountable owner and realistic completion date.',
      'Check off completed actions to update your scoreboard.',
    ],
  },
  {
    id: 'memo',
    stepNumber: 6,
    tabId: 'memo',
    shortLabel: 'Executive Report',
    title: 'Stage 6 · Executive Report',
    estimatedTime: '~2 min',
    headline: 'Review your on-screen board summary and export reports.',
    brief:
      'View a consolidated executive summary bringing together business health, cash position, priority actions, and sustainability outlook. Review on-screen anytime or export polished reports via the Reports menu.',
    checklist: [
      'Verify your executive summary reflects current priorities.',
      'Use Reports in the header for PDF, Word, PowerPoint, or CSV exports.',
    ],
  },
  {
    id: 'cashflow',
    stepNumber: 7,
    tabId: 'cashflow',
    shortLabel: 'Cash Flow',
    title: 'Stage 7 · Cash Flow & Working Capital Overview',
    estimatedTime: '~3 min',
    headline: 'Check cash runway, overdue debtors, and working capital headroom.',
    brief:
      'Enter or review cash in bank, receivables, payables, and monthly overheads to see how much cash headroom you hold and how collecting overdue invoices improves liquidity.',
    checklist: [
      'Update cash on hand, receivables, and short-term payables.',
      'Check cash runway and working capital indicators.',
    ],
  },
  {
    id: 'dashboard',
    stepNumber: 8,
    tabId: 'dashboard',
    shortLabel: 'Scoreboard',
    title: 'Stage 8 · Scoreboard & Continuity Check-ins',
    estimatedTime: '~2 min',
    headline: 'Keep momentum with weekly pulse checks and KPI tracking.',
    brief:
      'Track week-by-week progress against your starting baseline, log emerging concerns, and monitor core financial and operational KPIs across months.',
    checklist: [
      'Save a Joining Baseline once your first diagnostic is complete.',
      'Log quick weekly check-ins to monitor health and cash trends.',
    ],
  },
  {
    id: 'aicoach',
    stepNumber: 9,
    tabId: 'aicoach',
    shortLabel: 'AI Coach',
    title: 'Stage 9 · Chat with AI Coach',
    estimatedTime: 'Anytime',
    headline: 'Ask tailored questions grounded in your saved business workspace.',
    brief:
      'Discuss pricing, cash collection, staffing, or next steps with your AI Business Coach. Because it reads your active business context, you never need to repeat background details.',
    checklist: [
      'Ask a direct question about cash, sales, margin, or priorities.',
      'Use Challenge Me when you want tough assumptions stress-tested.',
    ],
  },
];

export type GuideRunState = 'ready' | 'running' | 'stopped';

interface HowToUseGuideProps {
  isOpen: boolean;
  runState: GuideRunState;
  stageIndex: number;
  isPublicPreview?: boolean;
  onStart: () => void;
  onStop: () => void;
  onSkip: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSelectStage: (index: number) => void;
  onClose: () => void;
}

export const HowToUseGuide: React.FC<HowToUseGuideProps> = ({
  isOpen,
  runState,
  stageIndex,
  isPublicPreview = false,
  onStart,
  onStop,
  onSkip,
  onNext,
  onPrev,
  onSelectStage,
  onClose,
}) => {
  if (!isOpen) return null;

  const safeIndex = Math.max(0, Math.min(stageIndex, BIZPULSE_GUIDE_STAGES.length - 1));
  const stage = BIZPULSE_GUIDE_STAGES[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === BIZPULSE_GUIDE_STAGES.length - 1;
  const isRunning = runState === 'running';

  return (
    <section
      aria-label="How to use BizPulse stage guide"
      className="bg-[#EDF3FD] border-b-2 border-[#0F52BA]/35 print:hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        {/* Top Row: Guide Title, Status & Primary Start / Stop / Skip Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded bg-[#0A2E6E] text-white flex items-center justify-center shrink-0 border-b-2 border-[#F5761A]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#0F52BA]">
                  How to Use BizPulse · Stage {stage.stepNumber} of {BIZPULSE_GUIDE_STAGES.length}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider border ${
                    isRunning
                      ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                      : runState === 'stopped'
                      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                      : 'bg-white text-[#0A2E6E] border-[#B7CEF7]'
                  }`}
                >
                  {isRunning ? 'Active Walkthrough' : runState === 'stopped' ? 'Stopped' : 'Ready'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569]">
                  <Clock className="w-3.5 h-3.5 text-[#0F52BA]" />
                  <span>{stage.estimatedTime}</span>
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#071936] tracking-tight">
                {stage.title}
              </h2>
            </div>
          </div>

          {/* Clear Large Controls: Start, Stop, Skip (+ Prev / Next when active) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isRunning ? (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white text-sm font-bold transition shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start</span>
              </button>
            ) : (
              <>
                {!isFirst && (
                  <button
                    type="button"
                    onClick={onPrev}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#0F172A]/20 text-sm font-semibold transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={isLast ? onStop : onNext}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white text-sm font-bold transition shadow-sm"
                >
                  <span>{isLast ? 'Finish Guide' : 'Next Stage'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onSkip}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#F5761A] hover:bg-[#E0650D] text-[#071936] border border-[#C25107]/30 text-sm font-bold transition"
              title="Skip this stage and jump to the next stage"
            >
              <SkipForward className="w-4 h-4" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-white hover:bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] text-sm font-bold transition"
              title="Stop the How to use walkthrough"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close How to use guide"
              className="p-2.5 rounded bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] border border-[#0F172A]/15 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stage Brief Card */}
        <div className="bg-white border border-[#B7CEF7] rounded p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#0F52BA]">
              Brief on This Stage
            </div>
            <p className="text-base font-bold text-[#071936]">{stage.headline}</p>
            <p className="text-sm text-[#334155] leading-relaxed">{stage.brief}</p>
            {isPublicPreview && (
              <p className="text-xs font-semibold text-[#0F52BA] pt-1">
                Sign in or create a Free Forever account below to run these stages with your own business data.
              </p>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#0F172A]/10 rounded p-3.5 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#0A2E6E]">
              What to Do Here
            </div>
            <ul className="space-y-1.5">
              {stage.checklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-[#0F172A]">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Stage Quick-Jump Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {BIZPULSE_GUIDE_STAGES.map((item, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                className={`px-3 py-1.5 rounded text-xs sm:text-sm font-semibold border transition whitespace-nowrap ${
                  active
                    ? 'bg-[#0A2E6E] text-white border-[#0A2E6E]'
                    : 'bg-white text-[#0F172A] border-[#0F172A]/15 hover:border-[#0F52BA] hover:text-[#0F52BA]'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
