const RISK_BANDS = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

const RISK_BAND_VALUES = Object.values(RISK_BANDS);

const RISK_BAND_THRESHOLDS = {
  LOW_MAX: 0.39,
  MEDIUM_MAX: 0.69,
};

const CUSTOMER_SEGMENTS = [
  'Price-Sensitive',
  'Convenience Seeker',
  'Premium Loyal',
  'First-Time Buyer',
  'Fleet & Commercial',
  'Warranty Expiring',
  'Occasional Driver',
];

const CUSTOMER_STATUSES = [
  'Active',
  'At Risk',
  'Dormant',
  'Recovered',
  'Churned',
];

const VEHICLE_MAKES = [
  'Maruti Suzuki',
  'Hyundai',
  'Tata',
  'Mahindra',
  'Toyota',
  'Honda',
  'Kia',
  'MG',
  'Skoda',
];

const VEHICLE_MODELS_BY_MAKE = {
  'Maruti Suzuki': [
    { model: 'Swift', variant: 'ZXi+ AGS', segment: 'Economy', basePrice: 850000 },
    { model: 'Baleno', variant: 'Alpha', segment: 'Economy', basePrice: 960000 },
    { model: 'Dzire', variant: 'ZXi+', segment: 'Economy', basePrice: 920000 },
    { model: 'Brezza', variant: 'ZXi+ AT', segment: 'Mid', basePrice: 1350000 },
    { model: 'Grand Vitara', variant: 'Alpha Hybrid', segment: 'Mid', basePrice: 1850000 },
    { model: 'Ertiga', variant: 'ZXi+ AT', segment: 'Mid', basePrice: 1320000 },
  ],
  Hyundai: [
    { model: 'i20', variant: 'Asta (O)', segment: 'Economy', basePrice: 1050000 },
    { model: 'Venue', variant: 'SX(O) DCT', segment: 'Mid', basePrice: 1340000 },
    { model: 'Creta', variant: 'SX(O) IVT', segment: 'Mid', basePrice: 1890000 },
    { model: 'Verna', variant: 'SX(O) Turbo', segment: 'Mid', basePrice: 1720000 },
    { model: 'Alcazar', variant: 'Signature', segment: 'Premium', basePrice: 2150000 },
    { model: 'Tucson', variant: 'Signature AWD', segment: 'Luxury', basePrice: 3550000 },
  ],
  Tata: [
    { model: 'Tiago', variant: 'XZ+', segment: 'Economy', basePrice: 780000 },
    { model: 'Punch', variant: 'Creative AMT', segment: 'Economy', basePrice: 950000 },
    { model: 'Altroz', variant: 'XZ+ DCA', segment: 'Economy', basePrice: 1020000 },
    { model: 'Nexon', variant: 'Fearless+ S', segment: 'Mid', basePrice: 1480000 },
    { model: 'Harrier', variant: 'Fearless+ Dark', segment: 'Premium', basePrice: 2550000 },
    { model: 'Safari', variant: 'Accomplished+', segment: 'Premium', basePrice: 2720000 },
  ],
  Mahindra: [
    { model: 'XUV300', variant: 'W8(O)', segment: 'Mid', basePrice: 1380000 },
    { model: 'Thar', variant: 'LX 4WD AT', segment: 'Mid', basePrice: 1740000 },
    { model: 'Scorpio-N', variant: 'Z8L 4Xplor', segment: 'Premium', basePrice: 2420000 },
    { model: 'XUV700', variant: 'AX7L AWD', segment: 'Premium', basePrice: 2680000 },
  ],
  Toyota: [
    { model: 'Glanza', variant: 'V AMT', segment: 'Economy', basePrice: 990000 },
    { model: 'Urban Cruiser Hyryder', variant: 'V Hybrid', segment: 'Mid', basePrice: 1920000 },
    { model: 'Innova Hycross', variant: 'ZX(O) Hybrid', segment: 'Premium', basePrice: 3050000 },
    { model: 'Fortuner', variant: 'Legender 4x4', segment: 'Luxury', basePrice: 4750000 },
    { model: 'Camry', variant: 'Hybrid', segment: 'Luxury', basePrice: 4650000 },
  ],
  Honda: [
    { model: 'Amaze', variant: 'VX CVT', segment: 'Economy', basePrice: 980000 },
    { model: 'City', variant: 'ZX e:HEV', segment: 'Mid', basePrice: 1950000 },
    { model: 'Elevate', variant: 'ZX CVT', segment: 'Mid', basePrice: 1620000 },
  ],
  Kia: [
    { model: 'Sonet', variant: 'GTX+ DCT', segment: 'Mid', basePrice: 1460000 },
    { model: 'Seltos', variant: 'X-Line Turbo', segment: 'Mid', basePrice: 2020000 },
    { model: 'Carens', variant: 'Luxury Plus', segment: 'Mid', basePrice: 1880000 },
    { model: 'EV6', variant: 'GT Line AWD', segment: 'Luxury', basePrice: 6590000 },
  ],
  MG: [
    { model: 'Astor', variant: 'Savvy Pro', segment: 'Mid', basePrice: 1750000 },
    { model: 'Hector', variant: 'Savvy Pro CVT', segment: 'Premium', basePrice: 2280000 },
    { model: 'ZS EV', variant: 'Exclusive Pro', segment: 'Premium', basePrice: 2540000 },
    { model: 'Gloster', variant: 'Savvy 4x4', segment: 'Luxury', basePrice: 4250000 },
  ],
  Skoda: [
    { model: 'Slavia', variant: 'Style 1.5 DSG', segment: 'Mid', basePrice: 1860000 },
    { model: 'Kushaq', variant: 'Monte Carlo DSG', segment: 'Mid', basePrice: 1940000 },
    { model: 'Kodiaq', variant: 'L&K 4x4', segment: 'Luxury', basePrice: 3990000 },
    { model: 'Superb', variant: 'L&K TSI', segment: 'Luxury', basePrice: 5400000 },
  ],
};

const VEHICLE_SEGMENTS = ['Economy', 'Mid', 'Premium', 'Luxury'];

const VEHICLE_SEGMENT_REVENUE = {
  Economy: { min: 8000, max: 15000, avg: 11500 },
  Mid: { min: 12000, max: 25000, avg: 18500 },
  Premium: { min: 20000, max: 45000, avg: 32000 },
  Luxury: { min: 35000, max: 80000, avg: 56000 },
};

const FUEL_TYPES = ['Petrol', 'Diesel', 'CNG', 'Hybrid', 'Electric'];
const TRANSMISSION_TYPES = ['Manual', 'Automatic', 'AMT', 'CVT', 'DCT'];

const SERVICE_TYPES = [
  'Periodic Maintenance',
  'Oil & Filter Change',
  'Brake Service',
  'AC Service',
  'Wheel Alignment & Balancing',
  'Battery & Electrical',
  'Major Overhaul',
  'Body & Paint',
  'Warranty Inspection',
  'Free First Service',
];

const SERVICE_STATUSES = ['Completed', 'In Progress', 'Cancelled'];

const INTERVENTION_TYPES = [
  'Standard Reminder',
  'WhatsApp Reminder',
  'Service Discount',
  'Pickup & Delivery',
  'Express Service Slot',
  'Courtesy Vehicle',
  'Advisor Personal Call',
  'Loyalty Bonus Points',
];

const OFFER_COSTS = {
  'Standard Reminder': 50,
  'WhatsApp Reminder': 80,
  'Service Discount': 1500,
  'Pickup & Delivery': 800,
  'Express Service Slot': 200,
  'Courtesy Vehicle': 1200,
  'Advisor Personal Call': 900,
  'Loyalty Bonus Points': 600,
};

const CHANNEL_TYPES = ['WhatsApp', 'SMS', 'Email', 'Phone Call', 'In-App'];

const APPOINTMENT_CHANNELS = ['Phone', 'WhatsApp', 'Website', 'App', 'Walk-in', 'Advisor'];

const OFFER_TYPES = [
  'No Offer',
  '10% Service Discount',
  '15% Service Discount',
  'Free Pickup & Drop',
  'Complimentary Wash & Checkup',
  'Express 60-Min Bay',
  'Courtesy Loaner Car',
  '1000 Loyalty Points',
];

const CAMPAIGN_TYPES = [
  'Preventive Retention',
  'Win-Back',
  'Warranty Expiry',
  'No-Show Recovery',
  'Seasonal Checkup',
  'Post-Decline Follow-Up',
];

const CAMPAIGN_STATUSES = ['Draft', 'Scheduled', 'Active', 'Completed', 'Paused'];

const APPOINTMENT_STATUSES = [
  'Booked',
  'Completed',
  'No-show',
  'Cancelled',
  'Rescheduled',
];

const INTERVENTION_STATUSES = [
  'Recommended',
  'Pending Approval',
  'Approved',
  'Sent',
  'Suppressed',
  'Rejected',
  'Expired',
];

const OUTCOME_STATUSES = [
  'Pending',
  'Delivered',
  'Responded',
  'Booked',
  'Completed',
  'No-show',
  'No Response',
  'Opted Out',
];

const CONTROL_ASSIGNMENTS = ['Treatment', 'Holdout Control'];

const UPLIFT_SEGMENTS = [
  'Persuadable',
  'Sure thing',
  'Lost cause',
  'Negative-response risk',
];

const ROLES = {
  ADMIN: 'admin',
  SERVICE_MANAGER: 'service_manager',
  ADVISOR: 'advisor',
  ANALYST: 'analyst',
};

const ROLE_VALUES = Object.values(ROLES);

const DEALERSHIPS_DATA = [
  {
    dealershipId: 'DLR-HYD-01',
    name: 'Apex Motors Hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    storeSize: 'Large',
    serviceCapacity: 42,
    averageServiceRevenue: 16800,
  },
  {
    dealershipId: 'DLR-WGL-02',
    name: 'Apex Motors Warangal',
    city: 'Warangal',
    state: 'Telangana',
    storeSize: 'Medium',
    serviceCapacity: 24,
    averageServiceRevenue: 13200,
  },
  {
    dealershipId: 'DLR-VJA-03',
    name: 'Apex Motors Vijayawada',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    storeSize: 'Medium',
    serviceCapacity: 28,
    averageServiceRevenue: 14500,
  },
];

const RISK_FEATURE_WEIGHTS = {
  daysSinceLastService: 0.28,
  kmSinceLastService: 0.22,
  overdueMileage: 0.18,
  vehicleAgeMonths: 0.08,
  serviceVisitsLast12m: -0.20,
  missedAppointments: 0.25,
  noShowCount: 0.22,
  ignoredReminders: 0.20,
  campaignResponseRate: -0.15,
  warrantyExpired: 0.18,
  lowSatisfactionFlag: 0.15,
  declinedWorkFlag: 0.12,
  timeSincePurchaseMonths: 0.06,
  hasBookedAppointment: -0.35,
  avgServiceInterval: 0.05,
  rescheduleCount: 0.10,
  cancelledAppointments: 0.14,
  daysSinceWarrantyExpiry: 0.11,
  lifetimeServiceSpendNorm: -0.09,
  optOutFlag: 0.24,
  premiumVehicleFlag: -0.07,
};

const DATASET_SIZES = {
  demo: {
    customers: 1000,
    vehicles: 1200,
    serviceOrders: 6000,
    appointments: 3000,
    campaigns: 20,
    campaignResponses: 15000,
  },
  small: {
    customers: 250,
    vehicles: 300,
    serviceOrders: 1500,
    appointments: 750,
    campaigns: 10,
    campaignResponses: 3500,
  },
  medium: {
    customers: 2500,
    vehicles: 3000,
    serviceOrders: 15000,
    appointments: 7500,
    campaigns: 30,
    campaignResponses: 35000,
  },
  large: {
    customers: 5000,
    vehicles: 6000,
    serviceOrders: 30000,
    appointments: 15000,
    campaigns: 40,
    campaignResponses: 70000,
  },
};

const DEFAULT_SETTINGS = {
  riskThresholds: {
    lowMax: 0.39,
    mediumMax: 0.69,
  },
  contactFrequencyCapDays: 14,
  maxMonthlyOutreachPerCustomer: 3,
  autoApproveLowCostThreshold: 100,
  holdoutControlPercentage: 10,
  defaultServiceIntervalDays: 180,
  defaultServiceIntervalKm: 10000,
  offerCosts: { ...OFFER_COSTS },
  requireManagerApprovalForDiscounts: true,
  currencySymbol: '₹',
  currencyCode: 'INR',
};

module.exports = {
  RISK_BANDS,
  RISK_BAND_VALUES,
  RISK_BAND_THRESHOLDS,
  CUSTOMER_SEGMENTS,
  CUSTOMER_STATUSES,
  VEHICLE_MAKES,
  VEHICLE_MODELS_BY_MAKE,
  VEHICLE_SEGMENTS,
  VEHICLE_SEGMENT_REVENUE,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
  SERVICE_TYPES,
  SERVICE_STATUSES,
  INTERVENTION_TYPES,
  OFFER_COSTS,
  CHANNEL_TYPES,
  APPOINTMENT_CHANNELS,
  OFFER_TYPES,
  CAMPAIGN_TYPES,
  CAMPAIGN_STATUSES,
  APPOINTMENT_STATUSES,
  INTERVENTION_STATUSES,
  OUTCOME_STATUSES,
  CONTROL_ASSIGNMENTS,
  UPLIFT_SEGMENTS,
  ROLES,
  ROLE_VALUES,
  DEALERSHIPS_DATA,
  RISK_FEATURE_WEIGHTS,
  DATASET_SIZES,
  DEFAULT_SETTINGS,
};
