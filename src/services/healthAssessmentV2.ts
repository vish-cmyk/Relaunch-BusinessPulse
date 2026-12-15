/**
 * BizPulse Health Assessment v2 — agreed 1–10 evidence-led model.
 *
 * Kept separate from the legacy status-based model until the UI and all
 * consumers can be migrated together. This prevents a partial migration
 * from corrupting existing cases or reports.
 */

export type HealthAssessmentBand =
  | 'Critical'
  | 'Needs work'
  | 'Strong'
  | 'Excellent'
  | 'Insufficient evidence';

export type HealthAssessmentCapability =
  | 'direction'
  | 'leadership'
  | 'sales'
  | 'marketing'
  | 'customer_relationships'
  | 'operations'
  | 'people'
  | 'financial_management'
  | 'cash_flow'
  | 'systems_data'
  | 'risk_continuity'
  | 'innovation_growth';

export interface HealthAssessmentQuestion {
  key: HealthAssessmentCapability;
  title: string;
  question: string;
}

export interface HealthAssessmentAnswer {
  score: number | null;
  evidence: string;
}

export interface HealthAssessmentDimensionResult {
  key: HealthAssessmentCapability;
  title: string;
  score: number | null;
  band: HealthAssessmentBand;
  evidence: string;
}

export interface HealthAssessmentResult {
  overallScore: number | null;
  overallBand: HealthAssessmentBand;
  ratedCount: number;
  insufficientEvidenceCount: number;
  dimensions: HealthAssessmentDimensionResult[];
  strengths: HealthAssessmentDimensionResult[];
  improvementAreas: HealthAssessmentDimensionResult[];
  missingEvidence: HealthAssessmentDimensionResult[];
}

export const HEALTH_ASSESSMENT_QUESTIONS: HealthAssessmentQuestion[] = [
  {
    key: 'direction',
    title: 'Business direction and strategy',
    question: 'Do you have clear business goals and a practical plan to achieve them?',
  },
  {
    key: 'leadership',
    title: 'Leadership and management',
    question: 'Are responsibilities, decisions and performance managed effectively?',
  },
  {
    key: 'sales',
    title: 'Sales and business development',
    question: 'Do you consistently attract, convert and retain profitable customers?',
  },
  {
    key: 'marketing',
    title: 'Marketing and market positioning',
    question: 'Do the right customers understand why they should choose your business?',
  },
  {
    key: 'customer_relationships',
    title: 'Customer relationships and retention',
    question: 'Do you understand customer needs and actively build repeat business?',
  },
  {
    key: 'operations',
    title: 'Operations and productivity',
    question: 'Are your everyday processes efficient, reliable and consistent?',
  },
  {
    key: 'people',
    title: 'People and capability',
    question: 'Do you have the right skills, capacity and people to deliver?',
  },
  {
    key: 'financial_management',
    title: 'Financial management',
    question: 'Do you understand profitability, costs and financial performance?',
  },
  {
    key: 'cash_flow',
    title: 'Cash flow and working capital',
    question: 'Can you anticipate and manage money coming into and going out of your business?',
  },
  {
    key: 'systems_data',
    title: 'Systems, technology and data',
    question: 'Do your systems provide reliable information and support efficient work?',
  },
  {
    key: 'risk_continuity',
    title: 'Risk and business continuity',
    question: 'Can your business manage disruption, key risks and unexpected events?',
  },
  {
    key: 'innovation_growth',
    title: 'Innovation and growth',
    question: 'Are you identifying and acting on opportunities to improve and grow?',
  },
];

export function getHealthAssessmentBand(score: number | null): HealthAssessmentBand {
  if (score === null || !Number.isFinite(score)) return 'Insufficient evidence';
  if (score < 1 || score > 10) {
    throw new RangeError('Health assessment scores must be whole numbers from 1 to 10.');
  }
  if (score <= 3) return 'Critical';
  if (score <= 6) return 'Needs work';
  if (score <= 8) return 'Strong';
  return 'Excellent';
}

/**
 * Calculates only from rated answers. A null score means the owner selected
 * "Not enough information"; it is never converted to zero or treated as healthy.
 */
export function calculateHealthAssessmentV2(
  answers: Partial<Record<HealthAssessmentCapability, HealthAssessmentAnswer>>
): HealthAssessmentResult {
  const dimensions = HEALTH_ASSESSMENT_QUESTIONS.map((question) => {
    const answer = answers[question.key];
    const score = answer?.score ?? null;
    if (score !== null && (!Number.isInteger(score) || score < 1 || score > 10)) {
      throw new RangeError('Each selected slider score must be a whole number from 1 to 10.');
    }
    const band = getHealthAssessmentBand(score);

    return {
      key: question.key,
      title: question.title,
      score,
      band,
      evidence: answer?.evidence?.trim() ?? '',
    };
  });

  const rated = dimensions.filter(
    (item): item is HealthAssessmentDimensionResult & { score: number } =>
      item.score !== null
  );
  const missingEvidence = dimensions.filter((item) => item.score === null);
  const overallScore =
    rated.length === 0
      ? null
      : Math.round((rated.reduce((total, item) => total + item.score, 0) / rated.length) * 10) / 10;

  const overallBand = getHealthAssessmentBand(overallScore);

  return {
    overallScore,
    overallBand,
    ratedCount: rated.length,
    insufficientEvidenceCount: missingEvidence.length,
    dimensions,
    strengths: [...rated]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3),
    improvementAreas: [...rated]
      .sort((a, b) => a.score - b.score)
      .slice(0, 3),
    missingEvidence,
  };
}
