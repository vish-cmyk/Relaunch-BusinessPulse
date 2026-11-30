import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import {
  CanonicalPlanTierId,
  MEMBERSHIP_BILLING_POLICIES,
  PLAN_COMPARISON_ROWS,
  PUBLIC_MEMBERSHIP_PLANS,
  PublicMembershipPlan,
} from '../data/membershipPlans';

interface PricingPageProps {
  onSelectPlan?: (planName: string, tierId: CanonicalPlanTierId) => void;
  currentTierId?: CanonicalPlanTierId;
  sectionId?: string;
}

const getCardChrome = (plan: PublicMembershipPlan) => {
  if (plan.highlight) {
    return {
      cardSurface:
        'bg-white text-[#071936] border-2 border-[#0F52BA] shadow-[0_22px_50px_-18px_rgba(5,14,36,0.62)]',
      topBar: 'bg-[#F5761A]',
      kicker: 'text-[#C25107]',
      subtitle: 'text-[#334155]',
      divider: 'border-[#0F172A]/10',
      checkIcon: 'text-[#0F52BA]',
      cta: 'bg-[#F5761A] hover:bg-[#E0650D] text-[#071936] focus-visible:ring-[#F5761A]',
    };
  }
  if (plan.id === 'free_trial') {
    return {
      cardSurface:
        'bg-white text-[#071936] border border-[#6495ED]/55 shadow-[0_20px_44px_-20px_rgba(5,14,36,0.55)]',
      topBar: 'bg-[#6495ED]',
      kicker: 'text-[#0F52BA]',
      subtitle: 'text-[#334155]',
      divider: 'border-[#0F172A]/10',
      checkIcon: 'text-[#15803D]',
      cta: 'bg-[#0F52BA] hover:bg-[#0A3D8F] text-white focus-visible:ring-[#6495ED]',
    };
  }
  if (plan.id === 'business_plus_monthly') {
    return {
      cardSurface:
        'bg-[#F4F8FF] text-[#071936] border border-[#B7CEF7] shadow-[0_20px_44px_-20px_rgba(5,14,36,0.55)]',
      topBar: 'bg-[#071936]',
      kicker: 'text-[#0A2E6E]',
      subtitle: 'text-[#334155]',
      divider: 'border-[#0A2E6E]/12',
      checkIcon: 'text-[#0F52BA]',
      cta: 'bg-[#071936] hover:bg-[#0A2E6E] text-white focus-visible:ring-[#6495ED]',
    };
  }
  return {
    cardSurface:
      'bg-white text-[#071936] border border-[#B7CEF7]/80 shadow-[0_20px_44px_-20px_rgba(5,14,36,0.52)]',
    topBar: 'bg-[#0F52BA]',
    kicker: 'text-[#0F52BA]',
    subtitle: 'text-[#334155]',
    divider: 'border-[#0F172A]/10',
    checkIcon: 'text-[#0F52BA]',
    cta: 'bg-[#EDF3FD] hover:bg-[#0F52BA] text-[#071936] hover:text-white border border-[#6495ED]/55 focus-visible:ring-[#0F52BA]',
  };
};

export const PricingPage: React.FC<PricingPageProps> = ({
  onSelectPlan,
  currentTierId,
  sectionId = 'membership-plans',
}) => {
  const [comparisonExpanded, setComparisonExpanded] = useState(true);

  return (
    <section
      id={sectionId}
      className="relative overflow-hidden bg-[#f4f6fa] border-t border-white/10 py-16 lg:py-20 text-[#313030]"
    >
      {/* Subtle Architectural Coordinate Grid */}
      <div
        className="pointer-events-none absolute inset-0 bizpulse-pricing-grid"
        aria-hidden="true"
      />

      {/* Restrained Abstract Geometric Vectors for Depth */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M-80 180 C 260 90, 560 320, 980 210 C 1210 150, 1380 210, 1520 140"
          stroke="#6495ED"
          strokeOpacity="0.28"
          strokeWidth="1.25"
        />
        <path
          d="M-60 660 C 310 540, 690 770, 1080 620 C 1270 545, 1390 590, 1510 530"
          stroke="#6495ED"
          strokeOpacity="0.2"
          strokeWidth="1"
        />
        <circle cx="1240" cy="150" r="210" stroke="#6495ED" strokeOpacity="0.16" strokeWidth="1" />
        <circle cx="1240" cy="150" r="135" stroke="#6495ED" strokeOpacity="0.12" strokeWidth="1" />
        <circle cx="160" cy="760" r="185" stroke="#6495ED" strokeOpacity="0.14" strokeWidth="1" />
        <line x1="210" y1="0" x2="430" y2="900" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth="1" />
        <line x1="1120" y1="0" x2="940" y2="900" stroke="#FFFFFF" strokeOpacity="0.05" strokeWidth="1" />
      </svg>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading & Clear Value Proposition */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#0F172A]/12 text-[#0F172A] pb-7">
          <div className="space-y-3 max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-[0.16em] text-[#0F52BA] font-semibold block">
              Transparent Membership Plans · New Zealand Dollars
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-[#071936] tracking-tight leading-tight">
              Permanent Free Access. Upgrade Only When Your Business Needs More Capacity.
            </h2>
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed max-w-2xl">
              Start on <strong className="text-[#071936] font-semibold">Free Forever</strong> with zero expiry and zero obligation. Paid plans are optional and progressively unlock deeper financial analysis, CRM, ROI scenarios, reporting, and ongoing reviews.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#0A2E6E] font-semibold shrink-0">
            <span>Free Never Expires</span>
            <span aria-hidden="true" className="text-[#F5761A]">·</span>
            <span>No Card Required</span>
            <span aria-hidden="true" className="text-[#F5761A]">·</span>
            <span>Monthly Reset</span>
          </div>
        </div>

        {/* Four-Tier Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {PUBLIC_MEMBERSHIP_PLANS.map((plan) => {
            const chrome = getCardChrome(plan);
            const isCurrent = currentTierId === plan.id;

            return (
              <article
                key={plan.id}
                className={`rounded-md overflow-hidden flex flex-col justify-between transition-transform duration-200 ${chrome.cardSurface}`}
              >
                <div>
                  {/* Subtle Top Brand Rule */}
                  <div className={`h-1.5 w-full ${chrome.topBar}`} aria-hidden="true" />

                  <div className="p-6 sm:p-7 space-y-5">
                    {/* Kicker + Title */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.14em]">
                        <span className={chrome.kicker}>{plan.badge}</span>
                        {isCurrent && (
                          <span className="text-[#15803D] font-semibold">Current Plan</span>
                        )}
                      </div>

                      <h3 className="text-xl font-bold text-[#071936] tracking-tight">
                        {plan.name}
                      </h3>
                    </div>

                    {/* Large, High-Contrast Price Display */}
                    <div className={`pb-5 border-b ${chrome.divider}`}>
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-4xl sm:text-[42px] font-extrabold leading-none tracking-tight text-[#071936]">
                          NZ${plan.priceNzd}
                        </span>
                        <span className="text-sm font-semibold text-[#475569]">/ month</span>
                      </div>
                      <p className="text-xs font-medium text-[#0F52BA] mt-2">
                        {plan.billingLabel}
                      </p>
                      <p className={`text-xs sm:text-[13px] mt-3 leading-relaxed ${chrome.subtitle}`}>
                        {plan.audience}
                      </p>
                    </div>

                    {/* Feature List */}
                    <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#0F172A]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 leading-snug">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${chrome.checkIcon}`}
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Pinned Bottom Action Button */}
                <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPlan?.(plan.name, plan.id)}
                    className={`w-full min-h-[44px] py-2.5 px-4 rounded text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 ${chrome.cta}`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Full Feature Comparison Table Across All Four Plans */}
        <div className="bg-white text-[#071936] rounded-md border border-[#B7CEF7] shadow-[0_20px_48px_-22px_rgba(5,14,36,0.58)] overflow-hidden">
          <div className="px-6 py-4 bg-[#F4F8FF] border-b border-[#0F172A]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#0F52BA] block">
                Plan Comparison
              </span>
              <h3 className="text-lg font-bold text-[#071936]">
                Full Feature &amp; Monthly Allowance Breakdown
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setComparisonExpanded((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-white hover:bg-[#EDF3FD] text-[#071936] border border-[#0F172A]/15 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>{comparisonExpanded ? 'Hide Comparison Table' : 'Show Comparison Table'}</span>
              {comparisonExpanded ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {comparisonExpanded && (
            <>
              {/* Desktop & Tablet Structured Comparison Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#0F172A]/12 bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#071936]">
                      <th className="py-3.5 px-6 w-[32%]">Capability</th>
                      <th className="py-3.5 px-4 text-center w-[17%]">
                        Free Forever
                        <span className="block font-mono text-[11px] font-bold text-[#0F52BA] mt-0.5 tabular-nums">
                          NZ$0 / mo
                        </span>
                      </th>
                      <th className="py-3.5 px-4 text-center w-[17%]">
                        Starter
                        <span className="block font-mono text-[11px] font-bold text-[#0F52BA] mt-0.5 tabular-nums">
                          NZ$29 / mo
                        </span>
                      </th>
                      <th className="py-3.5 px-4 text-center w-[17%] bg-[#EDF3FD]/70">
                        Growth
                        <span className="block font-mono text-[11px] font-bold text-[#C25107] mt-0.5 tabular-nums">
                          NZ$59 / mo
                        </span>
                      </th>
                      <th className="py-3.5 px-4 text-center w-[17%]">
                        Business Plus
                        <span className="block font-mono text-[11px] font-bold text-[#0A2E6E] mt-0.5 tabular-nums">
                          NZ$99 / mo
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F172A]/8 text-xs sm:text-[13px]">
                    {PLAN_COMPARISON_ROWS.map((row) => (
                      <tr key={row.capability} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-6">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#475569] block">
                            {row.category}
                          </span>
                          <span className="font-semibold text-[#071936]">{row.capability}</span>
                        </td>
                        <td className="py-3 px-4 text-center text-[#0F172A] font-medium tabular-nums">
                          {row.free}
                        </td>
                        <td className="py-3 px-4 text-center text-[#0F172A] font-medium tabular-nums">
                          {row.starter}
                        </td>
                        <td className="py-3 px-4 text-center text-[#071936] font-semibold bg-[#EDF3FD]/45 tabular-nums">
                          {row.growth}
                        </td>
                        <td className="py-3 px-4 text-center text-[#0F172A] font-medium tabular-nums">
                          {row.businessPlus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card-Row Comparison Layout */}
              <div className="md:hidden divide-y divide-[#0F172A]/10">
                {PLAN_COMPARISON_ROWS.map((row) => (
                  <div key={row.capability} className="p-4 space-y-2.5 text-xs">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#475569] block">
                        {row.category}
                      </span>
                      <strong className="text-sm text-[#071936]">{row.capability}</strong>
                    </div>
                    <div className="grid grid-cols-2 gap-2 tabular-nums">
                      <div className="bg-[#F8FAFC] p-2 rounded border border-[#0F172A]/8">
                        <span className="block text-[10px] font-bold text-[#0F52BA] uppercase">
                          Free Forever (NZ$0)
                        </span>
                        <span className="text-[#0F172A] font-medium">{row.free}</span>
                      </div>
                      <div className="bg-[#F8FAFC] p-2 rounded border border-[#0F172A]/8">
                        <span className="block text-[10px] font-bold text-[#0F52BA] uppercase">
                          Starter (NZ$29)
                        </span>
                        <span className="text-[#0F172A] font-medium">{row.starter}</span>
                      </div>
                      <div className="bg-[#EDF3FD] p-2 rounded border border-[#6495ED]/40">
                        <span className="block text-[10px] font-bold text-[#C25107] uppercase">
                          Growth (NZ$59)
                        </span>
                        <span className="text-[#071936] font-semibold">{row.growth}</span>
                      </div>
                      <div className="bg-[#F4F8FF] p-2 rounded border border-[#B7CEF7]">
                        <span className="block text-[10px] font-bold text-[#071936] uppercase">
                          Business Plus (NZ$99)
                        </span>
                        <span className="text-[#0F172A] font-medium">{row.businessPlus}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Access Rules, Auto-Reset & Data Protection Guarantee */}
        <div className="bg-[#F4F8FF] text-[#071936] border border-[#B7CEF7] rounded-md p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs sm:text-[13px]">
          <div className="space-y-1.5">
            <strong className="text-[#071936] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>Permanent Free Access &amp; Auto-Reset</span>
            </strong>
            <p className="text-[#334155] leading-relaxed">
              {MEMBERSHIP_BILLING_POLICIES.allowancePolicy}
            </p>
          </div>
          <div className="space-y-1.5">
            <strong className="text-[#071936] block">Optional Paid Upgrades</strong>
            <p className="text-[#334155] leading-relaxed">
              {MEMBERSHIP_BILLING_POLICIES.cancellationPolicy}
            </p>
          </div>
          <div className="space-y-1.5">
            <strong className="text-[#071936] block">NZD Pricing &amp; Billing Status</strong>
            <p className="text-[#334155] leading-relaxed">
              {MEMBERSHIP_BILLING_POLICIES.currencyNotice} {MEMBERSHIP_BILLING_POLICIES.gstNotice}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PricingPage;
