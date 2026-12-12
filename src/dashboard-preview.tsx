import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { WorkspaceHome } from './components/WorkspaceHome';
import type { CaseRecord } from './types/bizpulse';
import './index.css';

const sampleCase = {
  id: 'visual-preview-only',
  profile: {
    name: 'Northstar Services (sample business)',
    currency: 'NZD',
    industry: 'Professional services',
    country: 'New Zealand',
    isDemonstrationCase: true,
  },
  overallHealth: {
    overallScore: 76,
    overallRating: 'Good foundations · improvement opportunities',
    topThreePriorities: [{
      title: 'Strengthen cash-flow visibility',
      recommendedFocus: 'Review debtor follow-up and payment timing.',
      rationale: 'Illustrative preview content only.',
    }],
  },
  financials: {
    cashInBank: 48500,
    customerCount: 18,
    overdueReceivables: 6200,
  },
  crmContacts: Array.from({ length: 18 }, (_, index) => ({ id: `sample-${index}` })),
  actionPlan: [{
    id: 'sample-action-1',
    action: 'Review overdue invoices and agree follow-up dates',
    timeframe: 'This week',
    accountableRole: 'Business owner',
    completed: false,
    status: 'open',
  }],
  recommendations: {
    profitOpportunities: [{ title: 'Review service pricing' }, { title: 'Improve repeat business' }, { title: 'Reduce avoidable rework' }],
  },
} as unknown as CaseRecord;

function DashboardPreview() {
  const [notice, setNotice] = useState('This is a visual preview. Figures and business details are illustrative, not real.');
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="border-b border-[#B7CEF7] bg-[#EDF3FD] px-4 py-3 text-center text-sm font-semibold text-[#0F52BA]">
        DESIGN PREVIEW · SAMPLE CONTENT ONLY · NO SIGN-IN OR LIVE DATA CONNECTION
      </div>
      <header className="border-b border-[#D8E4F8] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F52BA] text-lg font-bold text-white">B</div>
            <div><div className="text-xl font-bold tracking-tight text-[#071936]">BizPulse</div><div className="text-xs font-medium text-[#64748B]">Your business. Your next move.</div></div>
          </div>
          <div className="hidden rounded-full bg-[#EDF3FD] px-4 py-2 text-sm font-semibold text-[#0F52BA] sm:block">Dashboard preview</div>
          <div className="rounded-lg border border-[#D8E4F8] px-3 py-2 text-sm font-semibold text-[#475569]">Sample workspace</div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 rounded-xl border border-[#B7CEF7] bg-white px-4 py-3 text-sm text-[#475569]" role="status">{notice}</div>
        <WorkspaceHome
          caseRecord={sampleCase}
          onNavigate={(tab) => setNotice(`Preview only: “${tab}” is part of the full BizPulse app and is not opened from this visual sample.`)}
          onOpenCoach={() => setNotice('Coach AI is shown here as a design preview. Live coaching is not connected in this isolated page.')}
        />
      </main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-2 text-center text-xs text-[#64748B]">RELAUNCH · Continuum Limited · Private design review</footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<DashboardPreview />);
