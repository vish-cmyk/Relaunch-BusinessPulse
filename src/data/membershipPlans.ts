export type CanonicalPlanTierId =
  | 'free_trial'
  | 'growth_monthly'
  | 'business_plus_monthly';

export interface PublicMembershipPlan {
  id: CanonicalPlanTierId;
  badge: string;
  name: string;
  audience: string;
  priceNzd: number;
  billingLabel: string;
  ctaLabel: string;
  highlight?: boolean;
  limits: {
    maxCustomCases: number;
    coachMessagesPerMonth: number;
    documentAuditsPerMonth: number;
    recommendationsPerMonth: number;
  };
  features: string[];
}

export interface PlanComparisonRow {
  category: string;
  capability: string;
  free: string;
  growth: string;
  businessPlus: string;
}

export const PUBLIC_MEMBERSHIP_PLANS: PublicMembershipPlan[] = [
  {
    id: 'free_trial',
    badge: 'FREE – FOREVER',
    name: 'Free Forever',
    audience:
      'Understand your business health, identify your biggest concerns and know what to address first. No credit card. No expiry. No obligation to upgrade.',
    priceNzd: 0,
    billingLabel: 'No expiry · Monthly limits auto-reset',
    ctaLabel: 'Get Started Free',
    limits: {
      maxCustomCases: 1,
      coachMessagesPerMonth: 15,
      documentAuditsPerMonth: 2,
      recommendationsPerMonth: 3,
    },
    features: [
      '1 private business workspace',
      '1 sample demo case',
      'Full Business Essentials profile',
      'Full Business Health questionnaire & 12-Capability scoring',
      'Business Health dashboard, score & explanations',
      '3 priority recommendations',
      '3 AI-generated diagnostic plans / month',
      '15 Business Companion interactions / month',
      '2 financial document audits / month',
      'Basic cash-flow overview',
      '3 priority actions',
      '2 basic business templates',
      'Basic on-screen executive summary',
    ],
  },
  {
    id: 'growth_monthly',
    badge: 'MOST POPULAR',
    name: 'Growth',
    audience:
      'For growing SMEs (3–20 staff) running structured monthly reviews, sales pipelines and deeper financial scenarios.',
    priceNzd: 59,
    billingLabel: 'Most chosen for 3–20 staff SMEs',
    ctaLabel: 'Choose Growth',
    highlight: true,
    limits: {
      maxCustomCases: 10,
      coachMessagesPerMonth: 120,
      documentAuditsPerMonth: 35,
      recommendationsPerMonth: 20,
    },
    features: [
      'Up to 10 private business workspaces',
      '20 AI-generated diagnostic plans / month',
      '120 Business Companion interactions / month',
      '35 financial document audits / month',
      'Cross-Document Financial & Trend Synthesis',
      'Full CRM + AI Business Development prospecting plans',
      'Margin sensitivity scenarios (Conservative / Base / Optimistic) + AI Risk Check',
      'Full Monthly Review & Quarterly Sustainability Reviews',
      '30+ SME KPI Tracker & AI KPI interpretation',
      'Challenge Me strategic stress-testing',
      'All exports: PDF, Word (.docx), PowerPoint (.pptx), CSV & Markdown',
    ],
  },
  {
    id: 'business_plus_monthly',
    badge: 'BUSINESS PLUS',
    name: 'Business Plus',
    audience:
      'For multi-entity owners and high-cadence operators managing multiple entities from one isolated vault.',
    priceNzd: 99,
    billingLabel: 'Built for multi-entity owners',
    ctaLabel: 'Choose Business Plus',
    limits: {
      maxCustomCases: 30,
      coachMessagesPerMonth: 400,
      documentAuditsPerMonth: 120,
      recommendationsPerMonth: 60,
    },
    features: [
      'Up to 30 private business workspaces',
      '60 AI-generated coaching plans / month',
      '400 Business Companion interactions / month',
      '120 financial document audits / month',
      'Cross-Document Financial & Trend Synthesis across all entities',
      'Full CRM, AI Business Development & ROI scenario suite',
      'Full Weekly, Monthly & Quarterly continuity cadence',
      'Full 30+ KPI library & AI KPI interpretation',
      'Challenge Me strategic stress-testing',
      'All exports: PDF, Word (.docx), PowerPoint (.pptx), CSV & Markdown',
    ],
  },
];

export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [
  {
    category: 'Workspaces',
    capability: 'Private business workspaces',
    free: '1 private workspace',
    growth: 'Up to 10 workspaces',
    businessPlus: 'Up to 30 workspaces',
  },
  {
    category: 'Workspaces',
    capability: 'Sample demo business case',
    free: '1 included',
    growth: '1 included',
    businessPlus: '1 included',
  },
  {
    category: 'Health & Diagnostics',
    capability: 'Business Essentials & 12-Capability scoring',
    free: 'Full access',
    growth: 'Full access',
    businessPlus: 'Full access',
  },
  {
    category: 'Health & Diagnostics',
    capability: 'Health dashboard, score & explanations',
    free: 'Full access',
    growth: 'Full access',
    businessPlus: 'Full access',
  },
  {
    category: 'Business Companion',
    capability: 'AI-generated diagnostic plans',
    free: '3 / month',
    growth: '20 / month',
    businessPlus: '60 / month',
  },
  {
    category: 'Business Companion',
    capability: 'Priority recommendations',
    free: '3 priority recommendations',
    growth: 'Full diagnostics',
    businessPlus: 'Full diagnostics',
  },
  {
    category: 'AI Coaching',
    capability: 'Business Companion interactions',
    free: '15 / month',
    growth: '120 / month',
    businessPlus: '400 / month',
  },
  {
    category: 'Financial Intelligence',
    capability: 'Financial document audits',
    free: '2 / month',
    growth: '35 / month',
    businessPlus: '120 / month',
  },
  {
    category: 'Financial Intelligence',
    capability: 'Cross-document financial synthesis',
    free: '—',
    growth: 'Included',
    businessPlus: 'Included',
  },
  {
    category: 'Financial Intelligence',
    capability: 'Cash-flow workbench & debt simulator',
    free: 'Basic overview',
    growth: 'Full 16-field ledger & simulator',
    businessPlus: 'Full 16-field ledger & simulator',
  },
  {
    category: 'Execution & Templates',
    capability: 'Priority actions & 30/60/90-day plan',
    free: '3 priority actions',
    growth: 'Full plan & KPI links',
    businessPlus: 'Full plan across entities',
  },
  {
    category: 'Execution & Templates',
    capability: 'Business templates & AI script generator',
    free: '2 basic templates',
    growth: 'All templates + AI scripts',
    businessPlus: 'All templates + AI scripts',
  },
  {
    category: 'Reporting',
    capability: 'Executive summary & file exports',
    free: 'Basic on-screen summary',
    growth: 'PDF, Word, PPTX, CSV & MD',
    businessPlus: 'PDF, Word, PPTX, CSV & MD',
  },
  {
    category: 'CRM, ROI & Continuity',
    capability: 'CRM & AI Business Development',
    free: '—',
    growth: 'Full CRM + AI BizDev',
    businessPlus: 'Full CRM + AI BizDev',
  },
  {
    category: 'CRM, ROI & Continuity',
    capability: 'ROI & margin sensitivity scenarios',
    free: '—',
    growth: 'Full Matrix + AI Risk Check',
    businessPlus: 'Full Matrix + AI Risk Check',
  },
  {
    category: 'CRM, ROI & Continuity',
    capability: 'Weekly / Monthly / Quarterly & KPI Tracker',
    free: '—',
    growth: 'Full Cadence + 30+ KPIs + AI',
    businessPlus: 'Full Cadence & KPIs',
  },
  {
    category: 'Advisory',
    capability: 'Challenge Me strategic interrogation',
    free: '—',
    growth: 'Included',
    businessPlus: 'Included',
  },
];

export const MEMBERSHIP_BILLING_POLICIES = {
  currencyNotice:
    'All paid memberships are priced monthly in New Zealand Dollars (NZD). Online payment processing is currently inactive during final commercial rollout.',
  gstNotice:
    'GST treatment is subject to final tax registration confirmation prior to public checkout activation.',
  allowancePolicy:
    'Free Forever never expires and monthly AI limits reset automatically on the 1st of each month. Saved profiles, health scores, and notes always remain accessible.',
  cancellationPolicy:
    'Paid subscriptions are completely optional with zero lock-in contracts. If a paid plan ends, your account safely returns to Free Forever without deleting any saved business data.',
};
