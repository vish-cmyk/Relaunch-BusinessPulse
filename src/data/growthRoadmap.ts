export interface RoadmapPillar {
  number: string;
  id: string;
  title: string;
  tagline: string;
  description: string;
  releaseStatus: string;
  capabilities: string[];
  availableNowLabel?: string;
  availableNowTab?: string;
}

export const BIZPULSE_VISION = {
  headline: 'BizPulse – Your Business. Your Opportunities. Your Next Move.',
  subheading: 'Your AI Business Companion for the journey ahead.',
  introParagraphs: [
    'BizPulse helps small and growing businesses understand their health, make informed decisions, identify opportunities and build sustainable performance.',
    'The current workspace brings business health, customer relationships, sales pipeline, financial scenarios and practical action planning together. Our roadmap builds on that foundation with deeper progress intelligence, a more continuous companion experience, succession readiness and opportunity discovery.',
  ],
  commitmentTitle: 'Our Commitment',
  commitmentParagraphs: [
    'We are developing BizPulse around the real needs of owner-led, service, trades and family businesses.',
    'We will release new capabilities progressively, after testing them for usefulness, reliability, privacy and clarity. Planned features will be clearly distinguished from capabilities available today.',
  ],
  ambitionLead: 'The ambition is simple:',
  ambitionStatement:
    'Help business owners understand where they stand, decide what matters next, measure progress and prepare their business for a stronger future.',
  disclaimer:
    'The four future pillars below are planned enhancements, not currently available services. Release timing and scope may evolve as we test with business owners.',
};

export const GROWTH_ROADMAP_PILLARS: RoadmapPillar[] = [
  {
    number: '01',
    id: 'crm',
    title: 'CRM & Customer Relationships',
    tagline: 'Build stronger customer relationships.',
    releaseStatus: 'Active in Release 1',
    description: 'A practical customer relationship workspace connected to business health and commercial performance.',
    capabilities: [
      'Customer, prospect, lead and partner records',
      'Contact details and interaction history',
      'Customer tier classification and concentration visibility',
      'Opportunity and recurring value tracking',
      'Business-specific workspace records',
    ],
    availableNowLabel: 'Open CRM & Clients',
    availableNowTab: 'clientmatrix',
  },
  {
    number: '02',
    id: 'lead-gen',
    title: 'AI-Assisted Business Development',
    tagline: 'Discover where your next customers could come from.',
    releaseStatus: 'Active in Release 1',
    description: 'Business development planning connected to health scores, financial context and the CRM pipeline.',
    capabilities: [
      'Ideal customer profiling',
      'Target-market and partnership opportunities',
      'Priority follow-up triage',
      'Prospecting strategies and outreach drafts',
      'Advanced campaign automation remains a future enhancement',
    ],
    availableNowLabel: 'Open Business Development & CRM',
    availableNowTab: 'clientmatrix',
  },
  {
    number: '03',
    id: 'pipeline',
    title: 'Sales Pipeline & Follow-up',
    tagline: 'Turn opportunities into customers.',
    releaseStatus: 'Active in Release 1',
    description: 'A structured way to record enquiries, sales stages, follow-up dates and pipeline activity.',
    capabilities: [
      'Lead, qualified, proposal and won/lost stages',
      'Follow-up dates and interaction logging',
      'Pipeline value visibility',
      'Follow-up planning across CRM and scoreboard',
      'Automated calendar and email reminders remain future enhancements',
    ],
    availableNowLabel: 'Review Pipeline & Scoreboard',
    availableNowTab: 'dashboard',
  },
  {
    number: '04',
    id: 'roi',
    title: 'ROI & Financial Analysis',
    tagline: 'Evaluate opportunities with transparent numbers.',
    releaseStatus: 'Active in Release 1',
    description: 'Editable ROI, break-even and financial sensitivity tools to help examine commercial decisions.',
    capabilities: [
      'ROI, payback and net-benefit calculations',
      'Break-even revenue checks',
      'Conservative, base and optimistic scenarios',
      'Cash and overdraft guardrails',
      'Decision assumptions made visible for review',
    ],
    availableNowLabel: 'Open ROI & Options Workbench',
    availableNowTab: 'options',
  },
  {
    number: '05',
    id: 'progress-intelligence',
    title: 'Business Progress & Performance Intelligence',
    tagline: 'Know where you stand. See how far you have come.',
    releaseStatus: 'Planned – future release',
    description: 'A connected view of business priorities, actions and performance over time, helping owners see whether decisions are producing measurable improvement.',
    capabilities: [
      'Track actions with owners, due dates and status',
      'Compare KPI results against baselines and targets',
      'Highlight overdue commitments and emerging risks',
      'Review progress over weekly, monthly and quarterly cycles',
      'Show evidence of improvement, not just recommendations',
    ],
  },
  {
    number: '06',
    id: 'business-companion',
    title: 'Your Ongoing Business Companion',
    tagline: 'A consistent companion alongside your business journey.',
    releaseStatus: 'Planned – future release',
    description: 'A more continuous, context-aware experience that helps owners revisit priorities, decisions and challenges without having to start from scratch.',
    capabilities: [
      'Maintain a clear record of business priorities and decisions',
      'Carry forward relevant context between review sessions',
      'Turn discussions into agreed actions and follow-ups',
      'Revisit earlier decisions and assess what changed',
      'Clearly distinguish saved facts, user views and AI assumptions',
    ],
  },
  {
    number: '07',
    id: 'continuity-succession',
    title: 'Business Continuity & Succession Readiness',
    tagline: 'Build a business prepared for what comes next.',
    releaseStatus: 'Planned – future release',
    description: 'A structured preparedness pathway for owner-operated and family businesses planning for unexpected absence, leadership change, retirement or sale.',
    capabilities: [
      'Identify owner and key-person dependencies',
      'Assess successor readiness and development needs',
      'Capture essential operating knowledge and relationships',
      'Prepare continuity contingencies for disruption',
      'Organise retirement, sale and ownership-transition readiness',
    ],
  },
  {
    number: '08',
    id: 'opportunity-intelligence',
    title: 'Opportunity & Growth Intelligence',
    tagline: 'Find opportunities you may be overlooking.',
    releaseStatus: 'Planned – future release',
    description: 'A practical opportunity discovery and evaluation pathway that helps owners compare growth options against capacity, cash and business priorities.',
    capabilities: [
      'Identify potential revenue and service opportunities',
      'Explore customer, market and partnership options',
      'Examine pricing, margin and cash-flow implications',
      'Compare options before committing resources',
      'Prioritise opportunities into an actionable growth plan',
    ],
  },
];
