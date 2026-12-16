import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface WorkspacePageMeta {
  id: string;
  shortTitle: string;
  title: string;
  category: string;
  subtitle: string;
}

export const WORKSPACE_PAGES: WorkspacePageMeta[] = [
  {
    id: 'essentials',
    shortTitle: 'Profile',
    title: '1. Business Profile & Security',
    category: 'Core Diagnostic',
    subtitle: 'Set your business identity, currency, key objective, and account security.',
  },
  {
    id: 'health',
    shortTitle: 'Health',
    title: '2. Business Health (12 Capabilities)',
    category: 'Core Diagnostic',
    subtitle: 'Score all 12 core business capabilities to calculate your live health score.',
  },
  {
    id: 'documents',
    shortTitle: 'Docs',
    title: '3. Financial & Document Audit',
    category: 'Core Diagnostic',
    subtitle: 'Upload P&L, debtor, or balance sheet files for verified commercial insights.',
  },
  {
    id: 'recommendations',
    shortTitle: 'Insights',
    title: '4. Priority Insights & Recommendations',
    category: 'Core Diagnostic',
    subtitle: 'Turn diagnostic evidence into clear commercial priorities and practical next steps.',
  },
  {
    id: 'roadmap',
    shortTitle: 'Action Plan',
    title: '5. 30 / 60 / 90-Day Action Plan',
    category: 'Core Diagnostic',
    subtitle: 'Assign owners, target dates, and track execution across 90 days.',
  },
  {
    id: 'memo',
    shortTitle: 'Executive Report',
    title: '6. Executive Report & Board Summary',
    category: 'Core Diagnostic',
    subtitle: 'Review your consolidated executive summary and export PDF, Word, or slides.',
  },
  {
    id: 'cashflow',
    shortTitle: 'Cash Flow',
    title: '7. Cash Flow & Working Capital Ledger',
    category: 'Financial & Tracking',
    subtitle: 'Model cash runway, overdue debtors, payables, and debt service coverage.',
  },
  {
    id: 'clientmatrix',
    shortTitle: 'CRM & Clients',
    title: '8. CRM Pipeline & Margin Simulator',
    category: 'Financial & Tracking',
    subtitle: 'Track key customers, concentration risk, outreach plans, and price changes.',
  },
  {
    id: 'options',
    shortTitle: 'ROI & Options',
    title: '9. ROI, Payback & Sensitivity Matrix',
    category: 'Financial & Tracking',
    subtitle: 'Evaluate commercial investments across payback period and break-even scenarios.',
  },
  {
    id: 'dashboard',
    shortTitle: 'Scoreboard & KPIs',
    title: '10. Scoreboard, Continuity & KPIs',
    category: 'Financial & Tracking',
    subtitle: 'Monitor your joining baseline, weekly check-ins, and monthly/quarterly KPIs.',
  },
  {
    id: 'sprint',
    shortTitle: '7-Day Sprint',
    title: '11. 7-Day Sprint & Communication Scripts',
    category: 'Financial & Tracking',
    subtitle: 'Immediate 7-day execution checklist and practical debtor/client templates.',
  },
  {
    id: 'growthroadmap',
    shortTitle: 'Growth Roadmap',
    title: '12. Platform Growth Roadmap',
    category: 'Financial & Tracking',
    subtitle: 'Explore capability milestones staged across business maturity.',
  },
  {
    id: 'challengeme',
    shortTitle: 'Challenge Me',
    title: '13. Challenge Me Stress-Test',
    category: 'Advisory',
    subtitle: 'Test key business decisions against your real cash and team capacity.',
  },
  {
    id: 'executiveassessment',
    shortTitle: 'Executive Assessment',
    title: '14. Executive 12-Capability Assessment',
    category: 'Core Diagnostic',
    subtitle: 'Complete and save a separate evidence-led executive review for this business.',
  },
  {
    id: 'succession',
    shortTitle: 'Succession',
    title: '15. Succession & Continuity Readiness',
    category: 'Business Continuity',
    subtitle: 'Prepare for owner absence, leadership change, retirement, family succession or sale.',
  },
  {
    id: 'meetingprep',
    shortTitle: 'Meeting Companion',
    title: '17. Business Opportunity & Meeting Companion',
    category: 'Business Development',
    subtitle: 'Prepare for customer meetings, handle objections thoughtfully, agree next steps and debrief opportunities.',
  },
  {
    id: 'aicoach',
    shortTitle: 'Companion',
    title: '16. Your Business Companion',
    category: 'Advisory',
    subtitle: 'Explore challenges, decisions and opportunities using your saved business context.',
  },
];

export const ADMIN_WORKSPACE_PAGE: WorkspacePageMeta = {
  id: 'admin',
  shortTitle: 'Admin Dashboard',
  title: '18. Administrator Dashboard',
  category: 'Governance',
  subtitle: 'Platform oversight, account status controls, pilot feedback, and audit log.',
};

export function getWorkspacePagesList(isAdmin: boolean): WorkspacePageMeta[] {
  return isAdmin ? [...WORKSPACE_PAGES, ADMIN_WORKSPACE_PAGE] : WORKSPACE_PAGES;
}

interface WorkspacePageNavProps {
  activeTab: string;
  isAdmin: boolean;
  variant: 'top' | 'bottom';
  onNavigatePage: (tabId: string) => void;
}

export const WorkspacePageNav: React.FC<WorkspacePageNavProps> = ({
  activeTab,
  isAdmin,
  variant,
  onNavigatePage,
}) => {
  const pages = getWorkspacePagesList(isAdmin);
  const currentIndex = pages.findIndex((p) => p.id === activeTab);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;
  const currentPage = pages[safeIndex];
  const prevPage = safeIndex > 0 ? pages[safeIndex - 1] : null;
  const nextPage = safeIndex < pages.length - 1 ? pages[safeIndex + 1] : null;

  if (variant === 'top') {
    return (
      <div className="mb-6 bg-white border border-[#0F172A]/12 rounded-md px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#0F52BA] font-semibold">
            <span>
              Page {safeIndex + 1} of {pages.length}
            </span>
            <span aria-hidden="true" className="text-[#94A3B8]">·</span>
            <span className="text-[#475569]">{currentPage.category}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#071936] tracking-tight">
            {currentPage.title}
          </h1>
          <p className="text-sm sm:text-base text-[#475569]">
            {currentPage.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!prevPage}
            onClick={() => prevPage && onNavigatePage(prevPage.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-[#0F172A]/15 bg-[#F8FAFC] hover:bg-[#EDF3FD] hover:border-[#0F52BA]/40 disabled:opacity-45 disabled:pointer-events-none text-sm font-semibold text-[#0F172A] transition whitespace-nowrap shrink-0"
            title={prevPage ? `Go to ${prevPage.title}` : 'You are on the first page'}
          >
            <ArrowLeft className="w-4 h-4 text-[#0F52BA] shrink-0" />
            <span>Previous Page</span>
            {prevPage && (
              <span className="hidden sm:inline text-[#475569] font-normal">
                · {prevPage.shortTitle}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!nextPage}
            onClick={() => nextPage && onNavigatePage(nextPage.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] disabled:opacity-45 disabled:pointer-events-none text-sm font-semibold text-white transition whitespace-nowrap shrink-0"
            title={nextPage ? `Go to ${nextPage.title}` : 'You are on the last page'}
          >
            <span>Next Page</span>
            {nextPage && (
              <span className="hidden sm:inline text-[#DCE8FC] font-normal">
                · {nextPage.shortTitle}
              </span>
            )}
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <nav
      aria-label="Page pagination"
      className="mt-8 pt-6 border-t border-[#0F172A]/12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden"
    >
      <button
        type="button"
        disabled={!prevPage}
        onClick={() => prevPage && onNavigatePage(prevPage.id)}
        className="inline-flex items-center justify-center sm:justify-start gap-2.5 px-4 py-3 rounded border border-[#0F172A]/15 bg-white hover:bg-[#EDF3FD] hover:border-[#0F52BA]/40 disabled:opacity-45 disabled:pointer-events-none text-sm font-semibold text-[#0F172A] transition whitespace-nowrap"
      >
        <ArrowLeft className="w-4 h-4 text-[#0F52BA] shrink-0" />
        <span>
          {prevPage ? `Previous Page: ${prevPage.shortTitle}` : 'Previous Page (Start)'}
        </span>
      </button>

      <div className="text-center text-sm font-medium text-[#475569] px-2">
        <span className="font-mono font-semibold text-[#0F52BA]">
          Page {safeIndex + 1} of {pages.length}
        </span>
        <span aria-hidden="true" className="mx-2 text-[#94A3B8]">·</span>
        <span className="font-semibold text-[#0F172A]">{currentPage.shortTitle}</span>
      </div>

      <button
        type="button"
        disabled={!nextPage}
        onClick={() => nextPage && onNavigatePage(nextPage.id)}
        className="inline-flex items-center justify-center sm:justify-end gap-2.5 px-4 py-3 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] disabled:opacity-45 disabled:pointer-events-none text-sm font-semibold text-white transition whitespace-nowrap"
      >
        <span>
          {nextPage ? `Next Page: ${nextPage.shortTitle}` : 'End of Workspace'}
        </span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>
    </nav>
  );
};
