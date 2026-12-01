export const RISK_BANDS = ['High', 'Medium', 'Low'];

export const RISK_THRESHOLDS = {
  HIGH: 70,
  MEDIUM: 40,
  LOW: 0,
};

export const CUSTOMER_SEGMENTS = [
  'Price-Sensitive',
  'Convenience Seeker',
  'Premium Loyal',
  'First-Time Buyer',
  'Fleet & Commercial',
  'Warranty Expiring',
  'Occasional Driver',
];

export const UPLIFT_SEGMENTS = [
  {
    key: 'Persuadables',
    label: 'Persuadables',
    description: 'Customers likely to return ONLY if contacted with a relevant retention offer.',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    key: 'Sure Things',
    label: 'Sure Things',
    description: 'Loyal customers expected to service regardless of outreach; avoid unnecessary discounts.',
    badgeClass: 'bg-green-50 text-green-700 border-green-200',
  },
  {
    key: 'Lost Causes',
    label: 'Lost Causes',
    description: 'Unlikely to respond even with high incentives; prioritize low-cost digital reminders only.',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  {
    key: 'Do Not Disturb',
    label: 'Do Not Disturb / Sleeping Dogs',
    description: 'Outreach may trigger opt-out or negative sentiment; suppress proactive campaigns.',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
];

export const INTERVENTION_TYPES = [
  { value: 'free_pickup_drop', label: 'Free Pickup & Drop', defaultCost: 450 },
  { value: 'service_discount_15', label: '15% Service Discount', defaultCost: 1200 },
  { value: 'complimentary_inspection', label: 'Complimentary 40-Point Checkup', defaultCost: 350 },
  { value: 'amc_renewal_bundle', label: 'AMC Renewal Incentive', defaultCost: 1500 },
  { value: 'warranty_extension_check', label: 'Extended Warranty Audit', defaultCost: 600 },
  { value: 'express_bay_priority', label: '90-Min Express Bay Slot', defaultCost: 250 },
  { value: 'advisor_concierge_call', label: 'Senior Advisor Concierge Call', defaultCost: 180 },
];

export const INTERVENTION_LABELS = INTERVENTION_TYPES.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});

export const CHANNELS = [
  { value: 'WhatsApp', label: 'WhatsApp' },
  { value: 'SMS', label: 'SMS' },
  { value: 'Email', label: 'Email' },
  { value: 'Phone Call', label: 'Advisor Call' },
];

export const CAMPAIGN_TYPES = [
  'Preventive Retention',
  'Win-Back',
  'Warranty Expiry',
  'No-Show Recovery',
  'Seasonal Checkup',
  'Post-Decline Follow-Up',
];

export const OFFER_TYPES = [
  'Free Pickup & Drop',
  '15% Periodic Service Discount',
  'Complimentary 40-Point Inspection',
  '₹1,500 Service Loyalty Voucher',
  'Priority 90-Min Express Service',
];

export const DEALERSHIPS = [
  { id: 'DLR-HYD-01', name: 'Apex Motors Hyderabad' },
  { id: 'DLR-WGL-02', name: 'Apex Motors Warangal' },
  { id: 'DLR-VJA-03', name: 'Apex Motors Vijayawada' },
];

export const INTERVENTION_STATUSES = [
  'Pending Review',
  'Approved',
  'Sent',
  'Booked',
  'Completed',
  'Suppressed',
];

export const COLORS_MAP = {
  risk: {
    High: {
      text: 'text-red-600',
      bg: 'bg-red-50',
      border: 'border-red-200',
      hex: '#ef4444',
    },
    Medium: {
      text: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      hex: '#f59e0b',
    },
    Low: {
      text: 'text-green-600',
      bg: 'bg-green-50',
      border: 'border-green-200',
      hex: '#22c55e',
    },
  },
  accent: {
    blue: '#3b82f6',
    navy: '#0f172a',
    green: '#16a34a',
    amber: '#d97706',
    red: '#dc2626',
  },
  status: {
    'Pending Review': 'bg-slate-100 text-slate-700 border-slate-200',
    Pending: 'bg-slate-100 text-slate-700 border-slate-200',
    Approved: 'bg-blue-50 text-blue-700 border-blue-200',
    Sent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Booked: 'bg-amber-50 text-amber-700 border-amber-200',
    Completed: 'bg-green-50 text-green-700 border-green-200',
    Recovered: 'bg-green-50 text-green-700 border-green-200',
    Suppressed: 'bg-red-50 text-red-700 border-red-200',
    Active: 'bg-blue-50 text-blue-700 border-blue-200',
    Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const INDUSTRY_BENCHMARKS = [
  {
    id: 'warranty-cliff',
    stat: '~70%',
    label: 'Post-Warranty Service Drop-Off',
    detail: 'Of vehicle owners stop visiting franchise service bays after factory warranty ends.',
    source: 'Cox Automotive Service Industry Study',
  },
  {
    id: 'retention-rate',
    stat: '30%',
    label: 'Average Franchise Retention Rate',
    detail: 'Share of original buyers retained for routine maintenance beyond Year 3.',
    source: 'NADA Data',
  },
  {
    id: 'fixed-ops-share',
    stat: '~48%',
    label: 'Dealership Gross Profit from Fixed Ops',
    detail: 'Service & parts absorb fixed overhead and sustain profitability during sales cycles.',
    source: 'NADA Financial Profile',
  },
  {
    id: 'margin-multiple',
    stat: '3x–5x',
    label: 'Service vs. Front-End Sales Margin',
    detail: 'Fixed operations deliver significantly higher gross margin % than new vehicle sales.',
    source: 'NADA Dealership Benchmark',
  },
  {
    id: 'convenience-defection',
    stat: '~35%',
    label: 'Defection Driven by Convenience Gaps',
    detail: 'Customers switching to multi-brand workshops cite pickup ease, wait time & transparency.',
    source: 'Cox Automotive',
  },
  {
    id: 'repurchase-lift',
    stat: '2.3x',
    label: 'Next-Vehicle Repurchase Likelihood',
    detail: 'Loyal service customers are more than twice as likely to buy their next vehicle at the same store.',
    source: 'Cox Automotive',
  },
  {
    id: 'proactive-recovery',
    stat: '18%–24%',
    label: 'Win-Back Uplift via Timely Outreach',
    detail: 'Targeted, incentive-matched engagement before dormancy improves service bay return rates.',
    source: 'Cox Automotive / Industry Benchmark',
  },
];

export const DEMO_USERS = [
  {
    name: 'Vikram Mehta',
    email: 'admin@serviceguard.ai',
    password: 'Demo@123',
    role: 'admin',
    roleLabel: 'Admin',
    dealership: 'Apex Motors Hyderabad',
    redirectPath: '/',
  },
  {
    name: 'Rajesh Kulkarni',
    email: 'manager@serviceguard.ai',
    password: 'Demo@123',
    role: 'service_manager',
    roleLabel: 'Service Manager',
    dealership: 'Apex Motors Hyderabad',
    redirectPath: '/retention',
  },
  {
    name: 'Sneha Nair',
    email: 'advisor@serviceguard.ai',
    password: 'Demo@123',
    role: 'advisor',
    roleLabel: 'Advisor',
    dealership: 'Apex Motors Hyderabad',
    redirectPath: '/retention',
  },
  {
    name: 'Arjun Reddy',
    email: 'analyst@serviceguard.ai',
    password: 'Demo@123',
    role: 'analyst',
    roleLabel: 'Analyst',
    dealership: 'All Dealerships (Analytics)',
    redirectPath: '/model',
  },
];

export const DEMO_SCENARIOS = [
  {
    key: 'priya',
    customerId: 'CUST-DEMO-001',
    name: 'Priya Sharma',
    title: 'Post-Warranty Defection Risk',
    vehicle: '2021 Hyundai Creta SX (Petrol)',
    riskBand: 'High',
    summary: 'Warranty expired 160 days ago; overdue for periodic service with prior declined work.',
    recommendedOffer: 'Pickup & Delivery via WhatsApp',
  },
  {
    key: 'rahul',
    customerId: 'CUST-DEMO-002',
    name: 'Rahul Verma',
    title: 'First-Service Follow-Up',
    vehicle: `${new Date().getFullYear()} Tata Nexon Fearless+ S (Petrol)`,
    riskBand: 'Medium',
    summary: 'Completed the first service; follow-up can encourage continued dealer visits.',
    recommendedOffer: 'Advisor Personal Call',
  },
  {
    key: 'anita',
    customerId: 'CUST-DEMO-003',
    name: 'Anita Rao',
    title: 'High-LTV Declining Engagement',
    vehicle: '2022 Honda City ZX e:HEV (Hybrid)',
    riskBand: 'High',
    summary: 'Missed scheduled 30k km appointment twice; high expected annual service revenue at risk.',
    recommendedOffer: 'Senior Advisor Concierge Call + Complimentary Checkup',
  },
];

export const DATASET_SIZES = [
  { value: 'demo', label: 'Demo (1,000 customers)', count: 1000 },
  { value: 'small', label: 'Small (250 customers)', count: 250 },
  { value: 'medium', label: 'Medium (2,500 customers)', count: 2500 },
  { value: 'large', label: 'Large (5,000 customers)', count: 5000 },
];

export const ROLE_LABELS = {
  admin: 'Dealer Principal',
  dealer_principal: 'Dealer Principal',
  service_director: 'Service Director',
  manager: 'Service Director',
  service_advisor: 'Service Advisor',
  advisor: 'Service Advisor',
  retention_analyst: 'Retention Analyst',
  analyst: 'Retention Analyst',
  crm_manager: 'CRM Manager',
};
