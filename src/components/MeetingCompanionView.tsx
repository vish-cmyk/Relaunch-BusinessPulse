import React, { useMemo, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, ClipboardCheck, MessageCircle, NotebookPen, Target } from 'lucide-react';

interface MeetingCompanionViewProps {
  businessName: string;
  onOpenCompanion: (prompt: string) => void;
}

export const MeetingCompanionView: React.FC<MeetingCompanionViewProps> = ({ businessName, onOpenCompanion }) => {
  const [prospect, setProspect] = useState('');
  const [meetingPurpose, setMeetingPurpose] = useState('Win a new customer');
  const [offering, setOffering] = useState('');
  const [knownNeeds, setKnownNeeds] = useState('');
  const [desiredOutcome, setDesiredOutcome] = useState('');
  const [concerns, setConcerns] = useState('');
  const [meetingStage, setMeetingStage] = useState('First conversation');
  const [notes, setNotes] = useState('');

  const ready = prospect.trim().length > 1 && meetingPurpose.trim().length > 2;
  const brief = useMemo(() => [
    'MEETING CONTEXT',
    `My business: ${businessName || 'Not specified'}`,
    `Prospect / organisation: ${prospect || 'Not specified'}`,
    `Meeting stage: ${meetingStage}`,
    `Purpose: ${meetingPurpose}`,
    `Our product or service: ${offering || 'Not specified'}`,
    `What I know about their needs: ${knownNeeds || 'Not yet known'}`,
    `My desired outcome: ${desiredOutcome || 'Not specified'}`,
    `Likely concerns or objections: ${concerns || 'Not yet known'}`,
    `Other context: ${notes || 'None provided'}`,
  ].join('\n'), [businessName, prospect, meetingStage, meetingPurpose, offering, knownNeeds, desiredOutcome, concerns, notes]);

  const askCompanion = (stage: 'prepare' | 'during' | 'debrief') => {
    const instruction = stage === 'prepare'
      ? 'Act as my practical business meeting partner. Using the meeting context below and my saved BizPulse business context, help me prepare to earn the opportunity ethically. Give me: (1) a concise meeting objective and success definition, (2) a tailored opening, (3) the 5 highest-value discovery questions, (4) likely buyer priorities and objections with honest responses, (5) evidence or proof points I should bring, (6) negotiation boundaries and questions to clarify before making commitments, (7) a strong next-step close. Distinguish facts from assumptions, do not invent facts about the prospect, and do not promise outcomes or recommend misleading pressure tactics. Keep it concise and usable in a live meeting.'
      : stage === 'during'
        ? 'I am in or about to re-enter this business meeting. Be my concise, ethical in-the-moment thinking partner. Based only on the context below, give me a short response I can use now: clarify the likely issue, suggest one or two useful questions to ask, offer a truthful way to respond to the concern, and identify any commitment I should avoid until verified. Do not invent facts, use pressure tactics, or give me a long script. If context is insufficient, tell me the single most useful question to ask.'
        : 'Help me debrief this business meeting using the context below and my saved BizPulse business context. Separate what was said from my interpretation. Identify the buyer needs, buying signals, unresolved questions, risks, commitments made, follow-up actions with owners and dates, and a professional follow-up message. Suggest the best next move without assuming the deal is won.';
    onOpenCompanion(`${instruction}\n\n${brief}`);
  };

  const inputClass = 'mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-3 text-sm text-[#0F172A] outline-none transition focus:border-[#0F52BA] focus:ring-2 focus:ring-[#0F52BA]/15';
  const labelClass = 'block text-sm font-semibold text-[#334155]';

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#C9D9F4] border-t-4 border-t-[#0F52BA] bg-gradient-to-r from-[#F1F6FF] to-white p-5 sm:p-7">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#0F52BA]"><BriefcaseBusiness className="h-4 w-4" /> Before, during and after the meeting</div>
        <h2 className="mt-3 text-2xl font-bold text-[#071936] sm:text-3xl">Walk into your next business meeting better prepared.</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#475569] sm:text-base">
          Give your Business Companion the context. It can help you prepare sharper questions, understand the buyer's needs, think through objections, protect your commercial boundaries and agree a clear next step. After the meeting, debrief and turn commitments into action.
        </p>
        <p className="mt-3 text-xs font-medium text-[#64748B]">Preparation support, not a guarantee of winning a deal. Your judgement and knowledge of the customer remain essential.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2"><NotebookPen className="h-5 w-5 text-[#0F52BA]" /><h3 className="text-lg font-bold text-[#071936]">Build your meeting brief</h3></div>
          <p className="mt-1 text-sm text-[#64748B]">A few details help the Companion give relevant, commercially grounded guidance.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Prospect / organisation
              <input className={inputClass} value={prospect} onChange={(e) => setProspect(e.target.value)} placeholder="Who are you meeting?" />
            </label>
            <label className={labelClass}>Meeting stage
              <select className={inputClass} value={meetingStage} onChange={(e) => setMeetingStage(e.target.value)}>
                <option>First conversation</option><option>Discovery meeting</option><option>Proposal presentation</option><option>Negotiation</option><option>Renewal / account review</option><option>Partnership discussion</option>
              </select>
            </label>
            <label className={labelClass + ' sm:col-span-2'}>What do you want to achieve?
              <select className={inputClass} value={meetingPurpose} onChange={(e) => setMeetingPurpose(e.target.value)}>
                <option>Win a new customer</option><option>Understand the customer's needs</option><option>Present a proposal</option><option>Negotiate price or terms</option><option>Grow an existing account</option><option>Resolve a concern or retain a customer</option><option>Explore a partnership</option>
              </select>
            </label>
            <label className={labelClass + ' sm:col-span-2'}>What product or service are you offering?
              <textarea className={inputClass} rows={2} value={offering} onChange={(e) => setOffering(e.target.value)} placeholder="Describe the value you believe you can provide." />
            </label>
            <label className={labelClass + ' sm:col-span-2'}>What do you know about their needs or challenges?
              <textarea className={inputClass} rows={3} value={knownNeeds} onChange={(e) => setKnownNeeds(e.target.value)} placeholder="What have they told you? What evidence do you have?" />
            </label>
            <label className={labelClass + ' sm:col-span-2'}>What would a good meeting outcome look like?
              <textarea className={inputClass} rows={2} value={desiredOutcome} onChange={(e) => setDesiredOutcome(e.target.value)} placeholder="For example: agreed site visit, decision-maker meeting, proposal invitation." />
            </label>
            <label className={labelClass + ' sm:col-span-2'}>What concerns or objections might arise?
              <textarea className={inputClass} rows={2} value={concerns} onChange={(e) => setConcerns(e.target.value)} placeholder="Price, timing, trust, alternatives, capacity, risk..." />
            </label>
            <label className={labelClass + ' sm:col-span-2'}>Other useful context (optional)
              <textarea className={inputClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="People attending, previous conversations, constraints or commitments." />
            </label>
          </div>
          <div className="mt-5 rounded-lg bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#64748B]">Avoid entering confidential third-party personal information or sensitive customer data unless you have a lawful basis and are comfortable sharing it with the service.</div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-[#D8E4F8] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2"><Target className="h-5 w-5 text-[#F5761A]" /><h3 className="text-lg font-bold text-[#071936]">Your Companion's meeting support</h3></div>
            <ul className="mt-4 space-y-3 text-sm text-[#475569]">
              <li className="flex gap-2"><ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F52BA]" /><span><strong className="text-[#0F172A]">Prepare:</strong> objectives, opening, discovery questions and proof points.</span></li>
              <li className="flex gap-2"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0F52BA]" /><span><strong className="text-[#0F172A]">Respond:</strong> think through objections, alternatives and negotiation boundaries.</span></li>
              <li className="flex gap-2"><ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#0F52BA]" /><span><strong className="text-[#0F172A]">Advance:</strong> agree a clear, realistic next step without overpromising.</span></li>
              <li className="flex gap-2"><NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-[#0F52BA]" /><span><strong className="text-[#0F172A]">Follow through:</strong> debrief, draft follow-up and identify actions.</span></li>
            </ul>
            <button type="button" disabled={!ready} onClick={() => askCompanion('prepare')} className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F52BA] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#0A3D8F] disabled:cursor-not-allowed disabled:opacity-40">Prepare me for this meeting <ArrowRight className="h-4 w-4" /></button>
            <button type="button" disabled={!ready} onClick={() => askCompanion('during')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#F5761A] bg-[#FFF7ED] px-4 py-3 text-sm font-bold text-[#9A3412] transition hover:bg-[#FFEDD5]">During the meeting: help me respond</button>
            <button type="button" disabled={!ready} onClick={() => askCompanion('debrief')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#0F52BA] bg-white px-4 py-3 text-sm font-bold text-[#0F52BA] transition hover:bg-[#EDF3FD] disabled:cursor-not-allowed disabled:opacity-40">After the meeting: debrief with Companion</button>
            {!ready && <p className="mt-2 text-center text-xs text-[#64748B]">Enter the prospect's name and meeting purpose to continue.</p>}
          </div>
          <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-5">
            <h4 className="font-bold text-[#9A3412]">A simple meeting discipline</h4>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#7C2D12]">
              <li>Listen before presenting.</li><li>Understand the business impact, not just the stated request.</li><li>Confirm decision criteria, timing and stakeholders.</li><li>Never promise what your business cannot deliver.</li><li>Finish with an agreed next action and date.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
};
