import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Lightbulb, RotateCcw, Sparkles } from 'lucide-react';

interface BusinessRealityCheckProps {
  onContinue: () => void;
}

const questions = [
  {
    category: 'Direction',
    question: 'Looking 12 months ahead, how confident are you that your business will be where you want it to be?',
    options: [
      'Very confident — I have a clear direction and plan.',
      'Reasonably confident, but there are uncertainties.',
      'I am working hard, but progress is slower than I want.',
      'I am not sure what the next level looks like.',
      'I am concerned that things could become more difficult.',
    ],
  },
  {
    category: 'Understanding',
    question: 'Do you know precisely what is holding your business back — and what could accelerate its growth?',
    options: [
      'Yes — I know the key issues and opportunities.',
      'I have a good idea, but have not investigated them fully.',
      'I can see several issues, but do not know which to tackle first.',
      'I suspect there are opportunities or problems I am overlooking.',
      'I need a clearer, more joined-up understanding of my business.',
    ],
  },
  {
    category: 'Perspective',
    question: 'When an important business decision comes up, who helps you challenge your thinking and explore the options?',
    options: [
      'I have a trusted adviser or business partner.',
      'I regularly discuss decisions with my team or network.',
      'I mostly rely on my own experience and judgement.',
      'I seek advice when a problem becomes urgent.',
      'I often have to work things out on my own.',
    ],
  },
  {
    category: 'Continuity',
    question: 'How much does your business depend on you personally to keep things moving?',
    options: [
      'It operates effectively without my constant involvement.',
      'My involvement is important, but I can step away.',
      'Most important decisions still come through me.',
      'I am involved in almost everything.',
      'It would struggle significantly if I were unavailable.',
    ],
  },
  {
    category: 'Execution',
    question: 'How consistently do you turn business ideas and decisions into measurable results?',
    options: [
      'We have clear priorities, accountability and regular reviews.',
      'We make plans, but follow-through can be inconsistent.',
      'We are often too busy dealing with immediate issues.',
      'Good ideas get discussed but are not always implemented.',
      'We need help deciding what to do next and staying on track.',
    ],
  },
];

export const BusinessRealityCheck: React.FC<BusinessRealityCheckProps> = ({ onContinue }) => {
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const current = questions[step];
  const average = useMemo(
    () => answers.length ? answers.reduce((sum, value) => sum + value, 0) / answers.length : 0,
    [answers]
  );

  const result = average < 1.5
    ? {
        title: 'You have strong foundations. Now think about your next level.',
        body: 'Your answers suggest that many of the right disciplines are already in place. The opportunity may be to connect your information, challenge assumptions and identify the next areas for improvement.',
        focus: 'Build on what is working and keep progress visible.',
      }
    : average < 2.8
      ? {
          title: 'You have momentum — but some important pieces may not be connected.',
          body: 'Your answers point to areas where a clearer view, an outside perspective or more consistent follow-through could make a meaningful difference.',
          focus: 'Connect the dots, choose the priorities and turn them into action.',
        }
      : {
          title: 'You may be carrying more of the business in your head than you should.',
          body: 'Your answers suggest that direction, insight, independent perspective or execution support could be stronger. That is not a judgement on your business; it is an opportunity to give it more structure and attention.',
          focus: 'Understand what matters most and create a practical way forward.',
        };

  const choose = (value: number) => {
    setAnswers((previous) => {
      const next = [...previous];
      next[step] = value;
      return next;
    });
  };

  const restart = () => {
    setAnswers([]);
    setStep(0);
    setShowResult(false);
  };

  return (
    <section id="business-reality-check" className="border-y border-[#D8E4F8] bg-gradient-to-br from-[#F1F6FF] via-white to-[#FFF7F0] py-14 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#B7CEF7] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#0F52BA]">
            <Compass className="h-4 w-4" /> A five-question business check
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#071936] sm:text-4xl">
            You know your business. But are you seeing its full potential?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
            Running a business leaves little time to step back and think. Take a few minutes to explore five questions that can reveal where greater clarity, perspective and progress may be possible.
          </p>
          <p className="mt-3 text-sm font-semibold text-[#0F52BA]">No scores to pass. No judgement. Just a fresh perspective.</p>
        </div>

        <div className="mx-auto mt-9 max-w-3xl rounded-2xl border border-[#D8E4F8] border-t-4 border-t-[#0F52BA] bg-white p-5 shadow-[0_12px_36px_rgba(15,82,186,0.08)] sm:p-8">
          {!showResult ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F52BA]">Question {step + 1} of {questions.length} · {current.category}</span>
                <span className="text-xs font-semibold tabular-nums text-[#64748B]">{Math.round((answers.filter((item) => item !== undefined).length / questions.length) * 100)}% complete</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E8EEF8]" aria-label={`Question ${step + 1} of ${questions.length}`}>
                <div className="h-full rounded-full bg-[#F5761A] transition-all duration-300" style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
              </div>
              <h3 className="mt-7 text-xl font-bold leading-snug text-[#071936] sm:text-2xl">{current.question}</h3>
              <div className="mt-5 grid gap-3">
                {current.options.map((option, index) => {
                  const selected = answers[step] === index;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => choose(index)}
                      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-sm leading-relaxed transition sm:text-base ${selected ? 'border-[#0F52BA] bg-[#EDF3FD] text-[#071936] ring-2 ring-[#0F52BA]/15' : 'border-[#D8E4F8] bg-white text-[#334155] hover:border-[#6495ED] hover:bg-[#F8FBFF]'}`}
                    >
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-[#0F52BA] bg-[#0F52BA] text-white' : 'border-[#94A3B8] bg-white'}`}>
                        {selected ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-transparent" />}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
                <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#475569] transition hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-35">
                  <ArrowLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  disabled={answers[step] === undefined}
                  onClick={() => step === questions.length - 1 ? setShowResult(true) : setStep((value) => value + 1)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F52BA] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0A3D8F] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {step === questions.length - 1 ? 'Reveal my business insight' : 'Next question'} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="py-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF2E8] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#B45309]">
                <Sparkles className="h-4 w-4" /> Your business reflection
              </div>
              <h3 className="mt-5 text-2xl font-bold leading-tight text-[#071936] sm:text-3xl">{result.title}</h3>
              <p className="mt-4 text-base leading-relaxed text-[#475569]">{result.body}</p>
              <div className="mt-6 rounded-xl border border-[#B7CEF7] bg-[#F5F8FE] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F52BA]"><Lightbulb className="h-5 w-5" /> A useful place to start</div>
                <p className="mt-2 text-base font-semibold text-[#071936]">{result.focus}</p>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-[#64748B]">
                This is an initial reflection based only on your answers, not a formal business assessment. BizPulse can help you build a fuller picture using your business context, evidence and priorities.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={onContinue} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#F5761A] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#E0650D]">
                  Explore what BizPulse can do <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" onClick={restart} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 py-3.5 text-sm font-semibold text-[#334155] transition hover:bg-[#F8FAFC]">
                  <RotateCcw className="h-4 w-4" /> Retake the check
                </button>
              </div>
            </div>
          )}
        </div>
        <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-relaxed text-[#64748B]">
          Your selections stay in this page experience and are not submitted as business records. You can choose whether to continue to BizPulse.
        </p>
      </div>
    </section>
  );
};
