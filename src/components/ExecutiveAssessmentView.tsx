import React, { useMemo, useState } from 'react';
import type { CaseRecord, ExecutiveAssessmentRecord, ExecutiveAssessmentResponse } from '../types/bizpulse';

interface ExecutiveAssessmentViewProps {
  caseRecord: CaseRecord;
  onSave: (updated: CaseRecord) => Promise<void> | void;
}

const CAPABILITIES = [
  { capability: 'Business direction and strategy', question: 'Do you have clear business goals and a practical plan to achieve them?', action: 'Confirm the three most important outcomes for the next 12 months. Turn them into quarterly targets, owners and review dates.' },
  { capability: 'Leadership and management', question: 'Are responsibilities, decisions and performance managed effectively?', action: 'Clarify who owns key decisions and outcomes. Introduce a short weekly review of commitments, blockers and results.' },
  { capability: 'Sales and business development', question: 'Do you consistently attract, convert and retain profitable customers?', action: 'Map the sales journey from first enquiry to repeat work. Identify one conversion bottleneck and track leads, quotes and wins.' },
  { capability: 'Marketing and market positioning', question: 'Do the right customers understand why they should choose your business?', action: 'Ask recent customers why they chose you. Sharpen one clear value proposition and test it across your website, proposals and conversations.' },
  { capability: 'Customer relationships and retention', question: 'Do you understand customer needs and actively build repeat business?', action: 'Create a simple follow-up routine for existing customers. Track repeat work, referrals, feedback and unresolved issues.' },
  { capability: 'Operations and productivity', question: 'Are your everyday processes efficient, reliable and consistent?', action: 'Map one recurring process from start to finish. Remove one avoidable delay, hand-off or rework point and measure the difference.' },
  { capability: 'People and capability', question: 'Do you have the right skills, capacity and people to deliver?', action: 'Compare current workload with available capacity and skills. Identify one training, recruitment or delegation gap.' },
  { capability: 'Financial management', question: 'Do you understand profitability, costs and financial performance?', action: 'Review current management accounts, margins and major cost movements. Confirm the numbers and assumptions before changing prices or spending.' },
  { capability: 'Cash flow and working capital', question: 'Can you anticipate and manage money coming into and going out of your business?', action: 'Build or refresh a 13-week cash-flow forecast using actual debtor, creditor and timing information. Do not infer cash position from this rating alone.' },
  { capability: 'Systems, technology and data', question: 'Do your systems provide reliable information and support efficient work?', action: 'List the systems used for customer, job and financial information. Identify one duplicate entry or unreliable report to fix.' },
  { capability: 'Risk and business continuity', question: 'Can your business manage disruption, key risks and unexpected events?', action: 'Identify the three most material operational risks and document a practical response, owner and backup arrangement for each.' },
  { capability: 'Innovation and growth', question: 'Are you identifying and acting on opportunities to improve and grow?', action: 'Choose one customer problem or growth opportunity. Test a small, low-cost experiment with a clear success measure.' },
];

const blankResponses = (): ExecutiveAssessmentResponse[] => CAPABILITIES.map((item) => ({
  capability: item.capability,
  question: item.question,
  score: null,
  notEnoughInformation: false,
  evidence: '',
  suggestedAction: item.action,
  owner: '',
  dueDate: '',
}));

export const ExecutiveAssessmentView: React.FC<ExecutiveAssessmentViewProps> = ({ caseRecord, onSave }) => {
  const existing = caseRecord.executiveAssessment;
  const [responses, setResponses] = useState<ExecutiveAssessmentResponse[]>(() => {
    if (!existing?.responses?.length) return blankResponses();
    return CAPABILITIES.map((item, index) => ({
      ...blankResponses()[index],
      ...(existing.responses.find((response) => response.capability === item.capability) || {}),
    }));
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const completed = responses.filter((item) => item.score !== null || item.notEnoughInformation).length;
  const scored = responses.filter((item) => item.score !== null);
  const average = scored.length ? scored.reduce((sum, item) => sum + (item.score || 0), 0) / scored.length : null;
  const priorities = useMemo(
    () => [...scored].filter((item) => (item.score || 0) <= 6).sort((a, b) => (a.score || 0) - (b.score || 0)).slice(0, 3),
    [responses]
  );

  const updateResponse = (index: number, patch: Partial<ExecutiveAssessmentResponse>) => {
    setResponses((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
    setSaveMessage('');
  };

  const handleSave = async () => {
    if (completed !== 12 || saving) return;
    const strengths = [...scored].filter((item) => (item.score || 0) >= 7).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3);
    const evidenceGaps = responses.filter((item) => item.notEnoughInformation || !item.evidence.trim()).map((item) =>
      item.capability + ' — ' + (item.notEnoughInformation ? 'rating not available' : 'supporting evidence not recorded')
    );
    const summary = average === null
      ? 'All 12 capabilities were reviewed, but no numerical ratings were supplied. Gather evidence before drawing conclusions.'
      : 'Average capability rating: ' + average.toFixed(1) + '/10 across ' + scored.length + ' scored capabilities. ' +
        (strengths[0] ? 'Highest-rated area: ' + strengths[0].capability + ' (' + strengths[0].score + '/10). ' : '') +
        (priorities[0] ? 'First area to examine: ' + priorities[0].capability + ' (' + priorities[0].score + '/10). ' : '') +
        (12 - scored.length) + ' capability rating(s) require further evidence. Treat this as a self-assessment, not an independently verified audit.';
    const record: ExecutiveAssessmentRecord = {
      frameworkVersion: 'bizpulse-executive-12-v1',
      completedAt: new Date().toISOString(),
      responses: responses.map((item) => ({ ...item })),
      averageScore: average === null ? null : Number(average.toFixed(2)),
      scoredCapabilities: scored.length,
      coverage: Math.round((scored.length / 12) * 100),
      executiveSummary: summary,
      strengths: strengths.map((item) => item.capability + ' (' + item.score + '/10)'),
      priorities: priorities.map((item) => item.capability + ' (' + item.score + '/10)'),
      evidenceGaps,
      thirtyDayPlan: priorities.map((item, index) => 'Days ' + (index === 0 ? '1–7' : index === 1 ? '8–14' : '15–30') + ': ' + (item.suggestedAction || 'Review this capability and agree a measurable next step.')),
      methodology: 'Owner-reported 1–10 self-assessment. Not enough information is excluded from the average. Scores are not independently verified and are not mapped to native BizPulse healthInputs. Financial and cash-flow conclusions require supporting records.',
    };
    setSaving(true);
    try {
      await onSave({ ...caseRecord, executiveAssessment: record, updatedAt: new Date().toISOString() });
      setSaveMessage('Assessment saved to this business record.');
    } catch (error: any) {
      setSaveMessage(error?.message || 'The assessment could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-[#0F52BA]">Separate executive review</p>
            <h2 className="mt-1 text-xl font-bold text-[#071936]">12-capability business assessment</h2>
            <p className="mt-1 text-sm text-slate-600">Business: <strong>{caseRecord.profile.name}</strong>. These ratings are stored separately from the native BizPulse Business Health assessment.</p>
          </div>
          <div className="rounded-md bg-slate-50 px-4 py-3 text-sm">
            <div className="font-semibold text-slate-800">{completed} of 12 completed</div>
            <div className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-[#0F52BA]" style={{ width: (completed / 12 * 100) + '%' }} />
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600">Rate each capability from 1 (critical) to 10 (excellent), or select “Not enough information”. Add evidence where possible. Missing information is never treated as zero.</p>
      </section>

      {CAPABILITIES.map((item, index) => {
        const response = responses[index];
        return (
          <section key={item.capability} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF1FC] text-sm font-bold text-[#0F52BA]">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-[#071936]">{item.capability}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.question}</p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-500">Critical</span>
              <input
                aria-label={'Score for ' + item.capability}
                className="min-w-0 flex-1 accent-[#0F52BA]"
                type="range"
                min="1"
                max="10"
                step="1"
                value={response.score ?? 5}
                disabled={response.notEnoughInformation}
                onChange={(event) => updateResponse(index, { score: Number(event.target.value), notEnoughInformation: false })}
              />
              <span className="min-w-12 rounded bg-[#EEF3FA] px-2 py-1 text-center text-sm font-bold text-[#0F52BA]">{response.notEnoughInformation ? 'N/A' : response.score === null ? '—' : response.score + '/10'}</span>
              <span className="text-xs font-semibold text-slate-500">Excellent</span>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={response.notEnoughInformation} onChange={(event) => updateResponse(index, { notEnoughInformation: event.target.checked, score: null })} />
              Not enough information to rate this capability
            </label>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-600">Evidence or observation</label>
            <textarea className="mt-1 w-full rounded-md border border-slate-300 p-3 text-sm focus:border-[#0F52BA] focus:outline-none" rows={2} maxLength={600} value={response.evidence} onChange={(event) => updateResponse(index, { evidence: event.target.value })} placeholder="A recent result, example, measure, or information still needed." />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-600">Action owner
                <input className="mt-1 block w-full rounded-md border border-slate-300 p-2 text-sm font-normal" maxLength={100} value={response.owner || ''} onChange={(event) => updateResponse(index, { owner: event.target.value })} placeholder="Name or role" />
              </label>
              <label className="block text-xs font-semibold text-slate-600">Target due date
                <input className="mt-1 block w-full rounded-md border border-slate-300 p-2 text-sm font-normal" type="date" value={response.dueDate || ''} onChange={(event) => updateResponse(index, { dueDate: event.target.value })} />
              </label>
            </div>
          </section>
        );
      })}

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-[#071936]">Save this executive assessment</h3>
            <p className="mt-1 text-sm text-slate-600">The saved review will be attached to the active business record and made available to its AI Coach.</p>
            {existing && <p className="mt-1 text-xs text-slate-500">Previous assessment saved: {new Date(existing.completedAt).toLocaleString()}</p>}
            {saveMessage && <p role="status" className="mt-2 text-sm font-semibold text-[#0F52BA]">{saveMessage}</p>}
          </div>
          <button type="button" disabled={completed !== 12 || saving} onClick={handleSave} className="rounded-md bg-[#0F52BA] px-5 py-3 text-sm font-bold text-white hover:bg-[#0A3D8F] disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? 'Saving…' : 'Save assessment to business record'}
          </button>
        </div>
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">Methodology: self-assessment only. “Not enough information” is excluded from the average. Financial and cash-flow conclusions require supporting records. This review does not replace professional accounting, legal or health-and-safety advice.</p>
      </section>
    </div>
  );
};
