const {
  RISK_BANDS,
  RISK_BAND_THRESHOLDS,
  RISK_FEATURE_WEIGHTS,
} = require('../config/constants');

const MODEL_VERSION = 'sg-logreg-v1.2';
const INTERCEPT = -1.15;
const LOGIT_SCALE = 2.1;

const FEATURE_LABELS = {
  daysSinceLastService: 'Days Since Last Service',
  kmSinceLastService: 'Kilometers Since Last Service',
  overdueMileage: 'Overdue Mileage Ratio',
  vehicleAgeMonths: 'Vehicle Age (Months)',
  serviceVisitsLast12m: 'Service Visits (Last 12m)',
  missedAppointments: 'Missed Appointments',
  noShowCount: 'No-Show Count',
  ignoredReminders: 'Ignored Outreach Reminders',
  campaignResponseRate: 'Campaign Response Rate',
  warrantyExpired: 'Warranty Expired',
  lowSatisfactionFlag: 'Low CSAT Flag (<= 2.5)',
  declinedWorkFlag: 'Declined Recommended Work',
  timeSincePurchaseMonths: 'Time Since Purchase (Months)',
  hasBookedAppointment: 'Has Upcoming Booked Appointment',
  avgServiceInterval: 'Average Service Interval (Days)',
  rescheduleCount: 'Appointment Reschedule Count',
  cancelledAppointments: 'Cancelled Appointments',
  daysSinceWarrantyExpiry: 'Months Past Warranty Expiry',
  lifetimeServiceSpendNorm: 'Lifetime Service Spend',
  optOutFlag: 'Marketing Opt-Out / No Consent',
  premiumVehicleFlag: 'Premium / Luxury Vehicle Segment',
};

const sigmoid = (z) => {
  if (z > 35) return 1;
  if (z < -35) return 0;
  return 1 / (1 + Math.exp(-z));
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const normalize = (value, min, max) => {
  if (max <= min) return 0;
  return clamp((Number(value || 0) - min) / (max - min), 0, 1);
};

const daysBetween = (dateA, dateB) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.max(0, (new Date(dateB).getTime() - new Date(dateA).getTime()) / msPerDay);
};

const monthsBetween = (dateA, dateB) => daysBetween(dateA, dateB) / 30.4375;

const classifyRiskBand = (score) => {
  if (score <= RISK_BAND_THRESHOLDS.LOW_MAX) return RISK_BANDS.LOW;
  if (score <= RISK_BAND_THRESHOLDS.MEDIUM_MAX) return RISK_BANDS.MEDIUM;
  return RISK_BANDS.HIGH;
};

const extractFeatures = (
  customer,
  vehicle = null,
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  referenceDate = new Date()
) => {
  const now = new Date(referenceDate);
  const completedOrders = serviceOrders
    .filter((o) => !o.serviceStatus || o.serviceStatus === 'Completed')
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate));

  const latestOrder = completedOrders[0] || null;
  const purchaseDate = vehicle?.purchaseDate || customer?.acquisitionDate || now;

  const daysSinceLastService = latestOrder
    ? daysBetween(latestOrder.serviceDate, now)
    : daysBetween(purchaseDate, now);

  const currentMileage = Number(vehicle?.currentMileage || 0);
  const mileageAtLastService = latestOrder
    ? Number(latestOrder.mileageAtService || 0)
    : 0;
  const kmSinceLastService = Math.max(0, currentMileage - mileageAtLastService);

  const recommendedIntervalKm = 10000;
  const overdueMileage = Math.max(0, (kmSinceLastService - recommendedIntervalKm) / recommendedIntervalKm);

  const currentYear = now.getFullYear();
  const modelYear = Number(vehicle?.modelYear || currentYear - 2);
  const vehicleAgeMonths = Math.max(0, (currentYear - modelYear) * 12);

  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const serviceVisitsLast12m = completedOrders.filter(
    (o) => new Date(o.serviceDate) >= oneYearAgo
  ).length;

  const noShowCount = appointments.filter(
    (a) => a.appointmentStatus === 'No-show' || a.noShowFlag === true
  ).length;
  const cancelledAppointments = appointments.filter(
    (a) => a.appointmentStatus === 'Cancelled'
  ).length;
  const missedAppointments = noShowCount + cancelledAppointments;

  const rescheduleCount = appointments.reduce(
    (sum, a) => sum + Number(a.rescheduleCount || 0),
    0
  );

  const hasBookedAppointment = appointments.some(
    (a) =>
      a.appointmentStatus === 'Booked' &&
      new Date(a.scheduledDate).getTime() >= now.getTime() - 24 * 60 * 60 * 1000
  )
    ? 1
    : 0;

  const totalResponses = campaignResponses.length;
  const positiveResponses = campaignResponses.filter(
    (r) => r.replied || r.clicked || r.appointmentBooked || r.serviceCompleted
  ).length;
  const ignoredReminders = campaignResponses.filter(
    (r) => r.delivered && !r.opened && !r.replied && !r.appointmentBooked
  ).length;
  const campaignResponseRate =
    totalResponses > 0 ? positiveResponses / totalResponses : 0.35;

  const warrantyEndDate = vehicle?.warrantyEndDate ? new Date(vehicle.warrantyEndDate) : null;
  const warrantyExpired = warrantyEndDate && warrantyEndDate < now ? 1 : 0;
  const monthsSinceWarrantyExpiry =
    warrantyExpired && warrantyEndDate ? monthsBetween(warrantyEndDate, now) : 0;

  const ratedOrders = completedOrders.filter(
    (o) => typeof o.customerSatisfactionScore === 'number'
  );
  const avgSatisfaction =
    ratedOrders.length > 0
      ? ratedOrders.reduce((s, o) => s + o.customerSatisfactionScore, 0) / ratedOrders.length
      : 4.2;
  const lowSatisfactionFlag = avgSatisfaction <= 2.5 ? 1 : 0;

  const declinedWorkFlag = completedOrders
    .slice(0, 2)
    .some((o) => o.recommendedWorkDeclined === true)
    ? 1
    : 0;

  const timeSincePurchaseMonths = monthsBetween(purchaseDate, now);

  let avgServiceInterval = 180;
  if (completedOrders.length >= 2) {
    let totalGap = 0;
    for (let i = 0; i < completedOrders.length - 1; i += 1) {
      totalGap += daysBetween(
        completedOrders[i + 1].serviceDate,
        completedOrders[i].serviceDate
      );
    }
    avgServiceInterval = totalGap / (completedOrders.length - 1);
  }

  const totalSpend = completedOrders.reduce(
    (sum, o) => sum + Number(o.totalRevenue || 0),
    0
  );
  const lifetimeServiceSpend = Math.max(totalSpend, Number(customer?.lifetimeValue || 0));

  const optOutFlag =
    customer?.optOut === true || customer?.marketingConsent === false ? 1 : 0;
  const premiumVehicleFlag =
    vehicle?.vehicleSegment === 'Premium' || vehicle?.vehicleSegment === 'Luxury' ? 1 : 0;

  return {
    daysSinceLastService: Math.round(daysSinceLastService),
    kmSinceLastService: Math.round(kmSinceLastService),
    overdueMileage: Number(overdueMileage.toFixed(2)),
    vehicleAgeMonths: Math.round(vehicleAgeMonths),
    serviceVisitsLast12m,
    missedAppointments,
    noShowCount,
    ignoredReminders,
    campaignResponseRate: Number(campaignResponseRate.toFixed(3)),
    warrantyExpired,
    lowSatisfactionFlag,
    declinedWorkFlag,
    timeSincePurchaseMonths: Math.round(timeSincePurchaseMonths),
    hasBookedAppointment,
    avgServiceInterval: Math.round(avgServiceInterval),
    rescheduleCount,
    cancelledAppointments,
    daysSinceWarrantyExpiry: Math.round(monthsSinceWarrantyExpiry),
    lifetimeServiceSpendNorm: Math.round(lifetimeServiceSpend),
    optOutFlag,
    premiumVehicleFlag,
  };
};

const normalizeFeatures = (raw) => ({
  daysSinceLastService: normalize(raw.daysSinceLastService, 30, 420),
  kmSinceLastService: normalize(raw.kmSinceLastService, 1000, 20000),
  overdueMileage: normalize(raw.overdueMileage, 0, 1.5),
  vehicleAgeMonths: normalize(raw.vehicleAgeMonths, 6, 96),
  serviceVisitsLast12m: normalize(raw.serviceVisitsLast12m, 0, 3),
  missedAppointments: normalize(raw.missedAppointments, 0, 4),
  noShowCount: normalize(raw.noShowCount, 0, 3),
  ignoredReminders: normalize(raw.ignoredReminders, 0, 6),
  campaignResponseRate: normalize(raw.campaignResponseRate, 0, 1),
  warrantyExpired: clamp(raw.warrantyExpired, 0, 1),
  lowSatisfactionFlag: clamp(raw.lowSatisfactionFlag, 0, 1),
  declinedWorkFlag: clamp(raw.declinedWorkFlag, 0, 1),
  timeSincePurchaseMonths: normalize(raw.timeSincePurchaseMonths, 3, 96),
  hasBookedAppointment: clamp(raw.hasBookedAppointment, 0, 1),
  avgServiceInterval: normalize(raw.avgServiceInterval, 120, 360),
  rescheduleCount: normalize(raw.rescheduleCount, 0, 4),
  cancelledAppointments: normalize(raw.cancelledAppointments, 0, 3),
  daysSinceWarrantyExpiry: normalize(raw.daysSinceWarrantyExpiry, 0, 48),
  lifetimeServiceSpendNorm: normalize(raw.lifetimeServiceSpendNorm, 5000, 120000),
  optOutFlag: clamp(raw.optOutFlag, 0, 1),
  premiumVehicleFlag: clamp(raw.premiumVehicleFlag, 0, 1),
});

const scoreCustomer = (
  customer,
  vehicle = null,
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  referenceDate = new Date(),
  modelArtifact = null
) => {
  const raw = extractFeatures(
    customer,
    vehicle,
    serviceOrders,
    appointments,
    campaignResponses,
    referenceDate
  );
  const normalized = normalizeFeatures(raw);
  const weights = modelArtifact?.coefficients || RISK_FEATURE_WEIGHTS;
  const logitScale = modelArtifact ? 1 : LOGIT_SCALE;

  let rawLogit = 0;
  const features = Object.keys(weights).map((name) => {
    const weight = weights[name];
    const value = raw[name];
    const normalizedValue = Number(normalized[name].toFixed(4));
    const contribution = Number((weight * normalizedValue * logitScale).toFixed(4));
    rawLogit += weight * normalizedValue;

    const absContrib = Math.abs(contribution);
    let impact = 'low';
    if (absContrib >= 0.14) impact = 'high';
    else if (absContrib >= 0.05) impact = 'medium';

    return {
      name,
      label: FEATURE_LABELS[name] || name,
      value,
      normalizedValue,
      weight,
      contribution,
      impact,
    };
  });

  const z = modelArtifact
    ? Number(modelArtifact.intercept || 0) + rawLogit
    : INTERCEPT + LOGIT_SCALE * rawLogit;
  let score = sigmoid(z);
  const overridesApplied = [];

  if (!modelArtifact && (raw.missedAppointments >= 3 || raw.noShowCount >= 3)) {
    if (score < 0.78) {
      score = 0.82;
      overridesApplied.push(
        'Missed 3+ appointments / no-shows: escalated to High risk'
      );
    }
  }

  if (!modelArtifact && raw.daysSinceLastService >= 365 && raw.hasBookedAppointment === 0) {
    if (score < 0.72) {
      score = 0.74;
      overridesApplied.push('Over 365 days since last service without booking: High risk floor');
    }
  }

  if (
    !modelArtifact &&
    raw.hasBookedAppointment === 1 &&
    raw.daysSinceLastService < 120 &&
    raw.missedAppointments === 0
  ) {
    if (score > 0.38) {
      score = 0.35;
      overridesApplied.push('Active upcoming booking & recent service: capped in Low risk');
    }
  }

  score = Number(clamp(score, 0.02, 0.98).toFixed(4));
  const band = classifyRiskBand(score);

  const topDrivers = [...features]
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .slice(0, 5)
    .map((f) => ({
      name: f.name,
      label: f.label,
      value: f.value,
      contribution: f.contribution,
      impact: f.impact,
      direction: f.contribution >= 0 ? 'increases_risk' : 'reduces_risk',
    }));

  return {
    score,
    band,
    features,
    topDrivers,
    overridesApplied,
    modelVersion: modelArtifact?.modelVersion || MODEL_VERSION,
    modelSource: modelArtifact?.dataSource || 'fixed_demo_weights',
  };
};

const batchScore = (itemsOrCustomers, context = {}) => {
  if (!Array.isArray(itemsOrCustomers)) {
    return [];
  }

  // Support array of pre-bundled { customer, vehicle, serviceOrders, appointments, campaignResponses }
  if (
    itemsOrCustomers.length > 0 &&
    itemsOrCustomers[0] &&
    itemsOrCustomers[0].customer
  ) {
    return itemsOrCustomers.map((item) => ({
      customerId: item.customer.customerId,
      ...scoreCustomer(
        item.customer,
        item.vehicle || null,
        item.serviceOrders || [],
        item.appointments || [],
        item.campaignResponses || [],
        context.referenceDate
      ),
    }));
  }

  const {
    vehiclesByCustomer = new Map(),
    ordersByCustomer = new Map(),
    appointmentsByCustomer = new Map(),
    responsesByCustomer = new Map(),
    referenceDate = new Date(),
  } = context;

  const getFromMap = (mapOrObj, key, fallback) => {
    if (mapOrObj instanceof Map) {
      return mapOrObj.get(key) ?? fallback;
    }
    return mapOrObj?.[key] ?? fallback;
  };

  return itemsOrCustomers.map((customer) => {
    const cid = customer.customerId;
    const vehicle = getFromMap(vehiclesByCustomer, cid, null);
    const serviceOrders = getFromMap(ordersByCustomer, cid, []);
    const appointments = getFromMap(appointmentsByCustomer, cid, []);
    const campaignResponses = getFromMap(responsesByCustomer, cid, []);

    return {
      customerId: cid,
      ...scoreCustomer(
        customer,
        vehicle,
        serviceOrders,
        appointments,
        campaignResponses,
        referenceDate
      ),
    };
  });
};

module.exports = {
  MODEL_VERSION,
  FEATURE_WEIGHTS: RISK_FEATURE_WEIGHTS,
  FEATURE_LABELS,
  sigmoid,
  normalize,
  classifyRiskBand,
  extractFeatures,
  normalizeFeatures,
  scoreCustomer,
  batchScore,
};
