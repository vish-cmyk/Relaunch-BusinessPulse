import React, { useMemo, useState } from 'react';
import type { CaseRecord, SuccessionReadinessRecord } from '../types/bizpulse';

interface SuccessionReadinessViewProps {
  caseRecord: CaseRecord;
  onSave: (updated: CaseRecord) => void;
}

const DEFAULT_RECORD: Omit<SuccessionReadinessRecord, 'reviewedAt'> = {
  ownerDependency: 'Not assessed',
  successorStatus: 'Not identified',
  knowledgeDocumentation: 'Not documented',
  keyRelationships: 'Owner-held',
  continuityPlan: 'None',
  transitionIntent: 'Not decided',
  transitionHorizon: 'Not decided',
  keyRisks: '',
  priorityActions: [],
};

const fieldClass =
  'w-full rounded border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F52BA]/30 focus:border-[#0F52BA]';
const labelClass = 'block text-sm font-semibold text-[#0F172A] mb-1.5';

export const SuccessionReadinessView: React.FC<SuccessionReadinessViewProps> = ({
  caseRecord,
  onSave,
}) => {
  const [record, setRecord] = useState<Omit<SuccessionReadinessRecord, 'reviewedAt'>>(
    () => ({ ...DEFAULT_RECORD, ...(caseRecord.successionPlan || {}) }),
  );
  const [actionsText, setActionsText] = useState(
    () => (caseRecord.successionPlan?.priorityActions || []).join('\n'),
  );
  const [savedAt, setSavedAt] = useState(caseRecord.successionPlan?.reviewedAt || '');

  const readiness = useMemo(() => {
    const items = [
      record.ownerDependency !== 'Not assessed',
      record.successorStatus !== 'Not identified',
      record.knowledgeDocumentation !== 'Not documented',
      record.keyRelationships !== 'Owner-held',
      record.continuityPlan !== 'None',
      record.transitionIntent !== 'Not decided',
      record.transitionHorizon !== 'Not decided',
    ];
    const completed = items.filter(Boolean).length;
    return { completed, total: items.length, percentage: Math.round((completed / items.length) * 100) };
  }, [record]);

  const update = <K extends keyof typeof DEFAULT_RECORD,>(
    key: K,
    value: (typeof DEFAULT_RECORD)[K],
  ) => setRecord((current) => ({ ...current, [key]: value }));

  const handleSave = () => {
    const next: SuccessionReadinessRecord = {
      ...record,
      priorityActions: actionsText.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 12),
      reviewedAt: new Date().toISOString(),
    };
    onSave({ ...caseRecord, successionPlan: next, updatedAt: new Date().toISOString() });
    setSavedAt(next.reviewedAt);
  };

  const SelectField = ({
    label,
    value,
    options,
    onChange,
  }: {
    label: string;
    value: string;
    options: string[];
    onChange: (value: string) => void;
  }) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <select className={fieldClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <section className="bizpulse-hero-gradient rounded p-6 sm:p-8 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-[#93C5FD]">Business continuity</p>
        <h1 className="text-2xl sm:text-3xl font-bold mt-2">Succession &amp; Continuity Readiness</h1>
        <p className="text-sm sm:text-base text-[#E2E8F0] mt-3 max-w-3xl leading-relaxed">
          Prepare your business to operate confidently through unexpected absence, leadership change,
          retirement, family succession or sale. Start with an honest picture of where you stand today.
        </p>
      </section>

      <section className="bg-white border border-[#CBD5E1] rounded p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Readiness snapshot</h2>
            <p className="text-sm text-[#475569] mt-1">Complete the seven areas below. This is a preparedness check, not a legal or valuation assessment.</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-[#0F52BA] tabular-nums">{readiness.percentage}%</div>
            <div className="text-xs text-[#64748B]">{readiness.completed} of {readiness.total} areas reviewed</div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
          <div className="h-full bg-[#0F52BA] transition-all" style={{ width: `${readiness.percentage}%` }} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SelectField label="How dependent is the business on you as owner?" value={record.ownerDependency} options={['Not assessed', 'Low', 'Moderate', 'High', 'Critical']} onChange={(value) => update('ownerDependency', value as SuccessionReadinessRecord['ownerDependency'])} />
          <SelectField label="Is a potential successor identified and prepared?" value={record.successorStatus} options={['Not identified', 'Potential successor identified', 'In development', 'Ready']} onChange={(value) => update('successorStatus', value as SuccessionReadinessRecord['successorStatus'])} />
          <SelectField label="How well is essential business knowledge documented?" value={record.knowledgeDocumentation} options={['Not documented', 'Partly documented', 'Documented and accessible']} onChange={(value) => update('knowledgeDocumentation', value as SuccessionReadinessRecord['knowledgeDocumentation'])} />
          <SelectField label="How are key customer and supplier relationships held?" value={record.keyRelationships} options={['Owner-held', 'Shared with team', 'Documented and transferable']} onChange={(value) => update('keyRelationships', value as SuccessionReadinessRecord['keyRelationships'])} />
          <SelectField label="What continuity arrangements exist if you are unavailable?" value={record.continuityPlan} options={['None', 'Informal', 'Documented', 'Tested']} onChange={(value) => update('continuityPlan', value as SuccessionReadinessRecord['continuityPlan'])} />
          <SelectField label="What is your likely transition direction?" value={record.transitionIntent} options={['Not decided', 'Family succession', 'Management succession', 'Sale', 'Retirement', 'Other']} onChange={(value) => update('transitionIntent', value as SuccessionReadinessRecord['transitionIntent'])} />
          <SelectField label="What is your indicative planning horizon?" value={record.transitionHorizon} options={['Not decided', 'Within 12 months', '1–3 years', '3–5 years', 'More than 5 years']} onChange={(value) => update('transitionHorizon', value as SuccessionReadinessRecord['transitionHorizon'])} />
        </div>
        <label className="block">
          <span className={labelClass}>Key-person risks, dependencies or gaps</span>
          <textarea className={fieldClass} rows={4} value={record.keyRisks} onChange={(event) => update('keyRisks', event.target.value)} placeholder="For example: only the owner can price complex jobs, approve payments or manage major customer relationships." />
        </label>
        <label className="block">
          <span className={labelClass}>Priority actions (one per line)</span>
          <textarea className={fieldClass} rows={4} value={actionsText} onChange={(event) => setActionsText(event.target.value)} placeholder={'Document critical operating procedures\nIntroduce a second contact for key customers\nIdentify and develop a potential successor'} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[#64748B]">
            {savedAt ? `Last saved: ${new Date(savedAt).toLocaleString()}` : 'Not yet saved'}
          </p>
          <button type="button" onClick={handleSave} className="px-5 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white text-sm font-semibold">
            Save readiness review
          </button>
        </div>
      </section>

      <p className="text-xs text-[#64748B] leading-relaxed">
        BizPulse provides planning prompts and organisational preparedness support. Ownership transfers,
        employment matters, legal documents, tax, valuation and sale transactions should be reviewed with
        appropriately qualified legal, accounting and business-sale professionals.
      </p>
    </div>
  );
};
