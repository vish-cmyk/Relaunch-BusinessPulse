import { computeRoiMetrics } from '../src/services/roiEngine';

export interface CoachSpecialistFinding {
  tool: 'roi_scenario_calculation';
  scenarioId: string;
  scenarioName: string;
  dataOrigin: 'user_entered' | 'draft_estimate' | 'unspecified';
  metrics: {
    monthlyGrossProfit: number;
    monthlyNetContribution: number;
    horizonNetBenefit: number;
    roiPct: number | null;
    paybackMonths: number | null;
    breakEvenMonthlyRevenue: number | null;
    riskAdjustedNetBenefit: number;
  };
}

/**
 * Runs the existing deterministic ROI engine on complete, validated scenarios.
 * Incomplete scenarios are deliberately excluded rather than filled with zeroes.
 */
export function calculateCoachRoiFindings(input: unknown): CoachSpecialistFinding[] {
  if (!Array.isArray(input)) return [];

  return input.slice(0, 20).flatMap((raw: any) => {
    if (!raw || typeof raw !== 'object') return [];
    const required = [
      'upfrontInvestment',
      'monthlyOperatingCost',
      'expectedMonthlyRevenue',
      'grossMarginPct',
      'monthsHorizon',
      'confidencePct',
    ];
    const values = required.map((key) => raw[key]);
    if (values.some((value) => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)))) {
      return [];
    }

    const [upfront, monthlyCost, monthlyRevenue, margin, horizon, confidence] = values.map(Number);
    if (
      upfront < 0 || monthlyCost < 0 || monthlyRevenue < 0 ||
      margin < 0 || margin > 100 || horizon <= 0 || horizon > 120 ||
      confidence < 0 || confidence > 100
    ) return [];

    const metrics = computeRoiMetrics(upfront, monthlyCost, monthlyRevenue, margin, horizon, confidence);
    if (!metrics.hasSufficientData) return [];

    return [{
      tool: 'roi_scenario_calculation' as const,
      scenarioId: String(raw.id || ''),
      scenarioName: String(raw.name || 'Unnamed scenario').slice(0, 120),
      dataOrigin: raw.dataOrigin === 'user_entered' || raw.dataOrigin === 'draft_estimate'
        ? raw.dataOrigin
        : 'unspecified',
      metrics: {
        monthlyGrossProfit: metrics.monthlyGrossProfit,
        monthlyNetContribution: metrics.monthlyNetContribution,
        horizonNetBenefit: metrics.horizonNetBenefit,
        roiPct: metrics.roiPct,
        paybackMonths: metrics.paybackMonths,
        breakEvenMonthlyRevenue: metrics.breakEvenMonthlyRevenue,
        riskAdjustedNetBenefit: metrics.riskAdjustedNetBenefit,
      },
    }];
  });
}

export function buildCoachSpecialistContext(input: unknown): string {
  const findings = calculateCoachRoiFindings(input);
  if (!findings.length) {
    return `\nSPECIALIST TOOL RESULT — ROI: No complete, valid ROI scenarios were available to calculate. Do not invent ROI, payback or break-even figures. Ask for missing inputs only if they materially affect the owner's decision.\n`;
  }

  const lines = findings.map((finding) => {
    const m = finding.metrics;
    const money = (value: number | null) => value === null ? 'not calculable' : value.toFixed(2);
    return [
      `Scenario: ${finding.scenarioName} [${finding.dataOrigin}]`,
      `monthly gross profit=${money(m.monthlyGrossProfit)}`,
      `monthly net contribution=${money(m.monthlyNetContribution)}`,
      `horizon net benefit=${money(m.horizonNetBenefit)}`,
      `ROI=${m.roiPct === null ? 'not calculable' : m.roiPct.toFixed(2) + '%'}`,
      `payback=${m.paybackMonths === null ? 'not calculable' : m.paybackMonths.toFixed(2) + ' months'}`,
      `break-even monthly revenue=${money(m.breakEvenMonthlyRevenue)}`,
      `risk-adjusted net benefit=${money(m.riskAdjustedNetBenefit)}`,
    ].join('; ');
  });

  return `\nSPECIALIST TOOL RESULT — DETERMINISTIC ROI ENGINE (currency follows the business profile):\n${lines.map((line) => '- ' + line).join('\n')}\nThese figures were calculated by the existing application ROI engine from supplied scenario inputs. Treat draft estimates as estimates, state assumptions, and explain that outputs are projections rather than guarantees. Do not recalculate or alter these figures.\n`;
}
