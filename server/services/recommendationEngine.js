const {
  INTERVENTION_TYPES,
  OFFER_COSTS,
  RISK_BANDS,
} = require('../config/constants');
const { calculateRevenueAtRisk } = require('./revenueEngine');

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const DEFAULT_CHANNEL_BY_INTERVENTION = {
  'Standard Reminder': 'SMS',
  'WhatsApp Reminder': 'WhatsApp',
  'Service Discount': 'WhatsApp',
  'Pickup & Delivery': 'WhatsApp',
  'Express Service Slot': 'SMS',
  'Courtesy Vehicle': 'Phone Call',
  'Advisor Personal Call': 'Phone Call',
  'Loyalty Bonus Points': 'Email',
};

const SEGMENT_AFFINITY = {
  'Price-Sensitive': {
    'Service Discount': 0.24,
    'Loyalty Bonus Points': 0.16,
    'WhatsApp Reminder': 0.08,
    'Standard Reminder': 0.06,
    'Express Service Slot': 0.05,
    'Pickup & Delivery': 0.04,
    'Advisor Personal Call': 0.03,
    'Courtesy Vehicle': 0.01,
  },
  'Convenience Seeker': {
    'Pickup & Delivery': 0.27,
    'Express Service Slot': 0.19,
    'WhatsApp Reminder': 0.12,
    'Courtesy Vehicle': 0.11,
    'Advisor Personal Call': 0.07,
    'Service Discount': 0.06,
    'Loyalty Bonus Points': 0.04,
    'Standard Reminder': 0.03,
  },
  'Premium Loyal': {
    'Courtesy Vehicle': 0.23,
    'Advisor Personal Call': 0.21,
    'Pickup & Delivery': 0.18,
    'Loyalty Bonus Points': 0.11,
    'Express Service Slot': 0.10,
    'WhatsApp Reminder': 0.07,
    'Service Discount': 0.04,
    'Standard Reminder': 0.02,
  },
  'First-Time Buyer': {
    'Advisor Personal Call': 0.21,
    'Express Service Slot': 0.17,
    'WhatsApp Reminder': 0.16,
    'Loyalty Bonus Points': 0.11,
    'Pickup & Delivery': 0.09,
    'Service Discount': 0.08,
    'Standard Reminder': 0.06,
    'Courtesy Vehicle': 0.04,
  },
  'Fleet & Commercial': {
    'Express Service Slot': 0.25,
    'Service Discount': 0.19,
    'Advisor Personal Call': 0.12,
    'Pickup & Delivery': 0.10,
    'Loyalty Bonus Points': 0.09,
    'WhatsApp Reminder': 0.07,
    'Standard Reminder': 0.06,
    'Courtesy Vehicle': 0.05,
  },
  'Warranty Expiring': {
    'Service Discount': 0.21,
    'Advisor Personal Call': 0.18,
    'Loyalty Bonus Points': 0.14,
    'Pickup & Delivery': 0.12,
    'WhatsApp Reminder': 0.10,
    'Express Service Slot': 0.09,
    'Courtesy Vehicle': 0.07,
    'Standard Reminder': 0.05,
  },
  'Occasional Driver': {
    'Pickup & Delivery': 0.22,
    'WhatsApp Reminder': 0.15,
    'Service Discount': 0.13,
    'Express Service Slot': 0.10,
    'Loyalty Bonus Points': 0.08,
    'Advisor Personal Call': 0.07,
    'Standard Reminder': 0.05,
    'Courtesy Vehicle': 0.04,
  },
};

const INTERVENTION_BASE_UPLIFT = {
  'Standard Reminder': 0.07,
  'WhatsApp Reminder': 0.12,
  'Service Discount': 0.22,
  'Pickup & Delivery': 0.20,
  'Express Service Slot': 0.15,
  'Courtesy Vehicle': 0.19,
  'Advisor Personal Call': 0.18,
  'Loyalty Bonus Points': 0.14,
};

const resolveChannel = (interventionType, preferredChannel) => {
  if (
    interventionType === 'Standard Reminder' ||
    interventionType === 'Courtesy Vehicle' ||
    interventionType === 'Advisor Personal Call'
  ) {
    return DEFAULT_CHANNEL_BY_INTERVENTION[interventionType];
  }
  if (
    preferredChannel &&
    ['WhatsApp', 'SMS', 'Email', 'Phone Call', 'In-App'].includes(preferredChannel)
  ) {
    if (
      (interventionType === 'Pickup & Delivery' ||
        interventionType === 'Service Discount' ||
        interventionType === 'WhatsApp Reminder') &&
      preferredChannel === 'WhatsApp'
    ) {
      return 'WhatsApp';
    }
    if (interventionType === 'Loyalty Bonus Points' && preferredChannel === 'Email') {
      return 'Email';
    }
  }
  return DEFAULT_CHANNEL_BY_INTERVENTION[interventionType] || preferredChannel || 'WhatsApp';
};

const buildReason = ({
  interventionType,
  segment,
  riskBand,
  noShowCount,
  declinedWork,
  channel,
  incrementalProb,
  expectedValueAfterCost,
}) => {
  const parts = [];
  if (noShowCount >= 2 && (interventionType === 'Pickup & Delivery' || interventionType === 'Advisor Personal Call')) {
    parts.push(`Strong fit for no-show recovery (${noShowCount} prior no-shows)`);
  } else {
    parts.push(`High affinity with ${segment} segment`);
  }

  if (declinedWork && interventionType === 'Service Discount') {
    parts.push('addresses previously declined maintenance');
  }
  if (riskBand === RISK_BANDS.HIGH) {
    parts.push('prioritized for High churn risk');
  }
  parts.push(
    `${channel} delivery yields ${(incrementalProb * 100).toFixed(1)}% incremental recovery lift and ₹${Math.round(expectedValueAfterCost).toLocaleString('en-IN')} net EV`
  );
  return parts.join('; ');
};

const classifyUpliftSegment = ({
  riskScore,
  maxIncrementalProb,
  baselineProb,
  avgSatisfaction,
  ignoredCount,
  optOut,
}) => {
  if (optOut || (avgSatisfaction <= 2.2 && ignoredCount >= 3)) {
    return 'Negative-response risk';
  }
  if (riskScore < 0.32 && baselineProb >= 0.32) {
    return 'Sure thing';
  }
  if (riskScore >= 0.91 && maxIncrementalProb < 0.11) {
    return 'Lost cause';
  }
  return 'Persuadable';
};

const evaluateCustomer = (
  customer,
  vehicle = null,
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  revenueInfo = null,
  settings = {}
) => {
  const rev =
    revenueInfo || calculateRevenueAtRisk(customer, vehicle, serviceOrders);
  const recoverableRevenue = Math.max(
    rev.expectedNextService || 0,
    rev.revenueAtRisk || 0,
    8000
  );

  const riskScore = clamp(Number(customer.riskScore ?? 0.5), 0, 1);
  const riskBand = customer.riskBand || RISK_BANDS.MEDIUM;
  const segment = customer.customerSegment || 'Convenience Seeker';
  const preferredChannel = customer.preferredChannel || 'WhatsApp';
  const segmentAffinities = SEGMENT_AFFINITY[segment] || SEGMENT_AFFINITY['Convenience Seeker'];

  const noShowCount = appointments.filter(
    (a) => a.appointmentStatus === 'No-show' || a.noShowFlag
  ).length;
  const hasBookedAppointment = appointments.some(
    (a) =>
      a.appointmentStatus === 'Booked' &&
      new Date(a.scheduledDate).getTime() >= Date.now() - 24 * 60 * 60 * 1000
  );
  const declinedWork = serviceOrders
    .slice(0, 2)
    .some((o) => o.recommendedWorkDeclined);
  const rated = serviceOrders.filter((o) => typeof o.customerSatisfactionScore === 'number');
  const avgSatisfaction =
    rated.length > 0
      ? rated.reduce((s, o) => s + o.customerSatisfactionScore, 0) / rated.length
      : 4.0;

  const totalCampaigns = campaignResponses.length;
  const respondedCampaigns = campaignResponses.filter(
    (r) => r.replied || r.clicked || r.appointmentBooked || r.serviceCompleted
  ).length;
  const ignoredCount = campaignResponses.filter(
    (r) => r.delivered && !r.opened && !r.replied
  ).length;
  const priorResponseBoost =
    totalCampaigns > 0 ? (respondedCampaigns / totalCampaigns - 0.3) * 0.08 : 0;

  const baselineRecoveryProbability = Number(
    clamp((1 - riskScore) * 0.48, 0.04, 0.45).toFixed(4)
  );

  let riskModifier = 1.0;
  if (riskBand === RISK_BANDS.HIGH) riskModifier = 1.12;
  else if (riskBand === RISK_BANDS.MEDIUM) riskModifier = 1.06;
  else riskModifier = 0.65;

  const vehicleSegment = vehicle?.vehicleSegment || 'Mid';
  const offerCosts = settings.offerCosts || OFFER_COSTS;

  const evaluated = INTERVENTION_TYPES.map((interventionType) => {
    const offerCost = offerCosts[interventionType] ?? OFFER_COSTS[interventionType] ?? 100;
    const channel = resolveChannel(interventionType, preferredChannel);

    const baseLift = INTERVENTION_BASE_UPLIFT[interventionType] || 0.1;
    const affinityLift = segmentAffinities[interventionType] || 0.05;
    const channelBonus = channel === preferredChannel ? 0.05 : 0;

    let contextBonus = 0;
    if (
      noShowCount >= 2 &&
      (interventionType === 'Pickup & Delivery' ||
        interventionType === 'Advisor Personal Call')
    ) {
      contextBonus += 0.07;
    }
    if (declinedWork && interventionType === 'Service Discount') {
      contextBonus += 0.06;
    }
    if (
      (vehicleSegment === 'Premium' || vehicleSegment === 'Luxury') &&
      (interventionType === 'Courtesy Vehicle' ||
        interventionType === 'Pickup & Delivery' ||
        interventionType === 'Advisor Personal Call')
    ) {
      contextBonus += 0.05;
    }
    if (
      vehicleSegment === 'Economy' &&
      interventionType === 'Courtesy Vehicle'
    ) {
      contextBonus -= 0.08;
    }

    const rawIncremental =
      (baseLift * 0.45 + affinityLift * 0.85 + channelBonus + contextBonus + priorResponseBoost) *
      riskModifier;

    const incrementalRecoveryProbability = Number(
      clamp(rawIncremental, 0.02, 0.58).toFixed(4)
    );

    const expectedRecoverableRevenue = Math.round(recoverableRevenue);
    const expectedValueAfterCost = Math.round(
      incrementalRecoveryProbability * expectedRecoverableRevenue - offerCost
    );

    return {
      interventionType,
      channel,
      offerCost,
      baselineRecoveryProbability,
      incrementalRecoveryProbability,
      expectedRecoverableRevenue,
      expectedValueAfterCost,
      recommendedReason: buildReason({
        interventionType,
        segment,
        riskBand,
        noShowCount,
        declinedWork,
        channel,
        incrementalProb: incrementalRecoveryProbability,
        expectedValueAfterCost,
      }),
    };
  });

  evaluated.sort((a, b) => {
    if (b.expectedValueAfterCost !== a.expectedValueAfterCost) {
      return b.expectedValueAfterCost - a.expectedValueAfterCost;
    }
    return b.incrementalRecoveryProbability - a.incrementalRecoveryProbability;
  });

  const rankedInterventions = evaluated.map((item, idx) => ({
    ...item,
    recommendedRank: idx + 1,
  }));

  const maxIncrementalProb = rankedInterventions[0]?.incrementalRecoveryProbability || 0;
  const upliftSegment = classifyUpliftSegment({
    riskScore,
    maxIncrementalProb,
    baselineProb: baselineRecoveryProbability,
    avgSatisfaction,
    ignoredCount,
    optOut: customer.optOut === true,
  });

  const suppressionReasons = [];
  if (customer.marketingConsent === false) {
    suppressionReasons.push('No marketing consent on file');
  }
  if (customer.optOut === true) {
    suppressionReasons.push('Customer opted out of promotional outreach');
  }
  if (hasBookedAppointment) {
    suppressionReasons.push('Existing upcoming service appointment already booked');
  }
  if (upliftSegment === 'Negative-response risk') {
    suppressionReasons.push('Negative-response risk detected from low CSAT and ignored outreach');
  }

  const suppressed = suppressionReasons.length > 0;

  return {
    customerId: customer.customerId,
    vehicleId: vehicle?.vehicleId || null,
    dealershipId: customer.dealershipId,
    suppressed,
    suppressionReasons,
    upliftSegment,
    recoverableRevenue: Math.round(recoverableRevenue),
    rankedInterventions,
    topRecommendation: rankedInterventions[0] || null,
  };
};

module.exports = {
  evaluateCustomer,
  INTERVENTION_TYPES,
  OFFER_COSTS,
  SEGMENT_AFFINITY,
};
