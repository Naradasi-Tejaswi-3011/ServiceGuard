const { v4: uuidv4 } = require('uuid');
const Intervention = require('../models/Intervention');
const Customer = require('../models/Customer');
const AuditLog = require('../models/AuditLog');
const { classifyRiskBand } = require('./riskEngine');

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

// Deterministic string hash + seeded PRNG (Mulberry32)
const hashString = (str) => {
  let hash = 2166136261;
  const input = String(str || 'serviceguard');
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const createSeededRng = (seedInput) => {
  let state = hashString(seedInput) || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const computeSimulatedOutcome = (customer, vehicle = null, intervention = {}, options = {}) => {
  const seedBase = `${customer.customerId || 'CUST'}:${intervention.interventionType || 'Default'}`;
  const rng = createSeededRng(seedBase);

  // Small controlled variation element if requested or for multi-campaign nuance
  const controlledJitter = options.variationSeed
    ? (createSeededRng(`${seedBase}:${options.variationSeed}`)() - 0.5) * 0.06
    : (rng() - 0.5) * 0.04;

  const isHoldout = intervention.controlAssignment === 'Holdout Control';
  const baselineProb = clamp(Number(intervention.baselineRecoveryProbability ?? 0.16), 0.02, 0.55);
  const incrementalProb = clamp(
    Number(intervention.incrementalRecoveryProbability ?? 0.18),
    0.02,
    0.55
  );

  const channelMultiplierMap = {
    WhatsApp: 1.08,
    'Phone Call': 1.12,
    SMS: 0.96,
    Email: 0.90,
    'In-App': 1.0,
  };
  const channelBoost = channelMultiplierMap[intervention.channel] || 1.0;

  const deliveryRate =
    customer.optOut || customer.marketingConsent === false
      ? 0
      : intervention.channel === 'Phone Call'
        ? 0.86
        : 0.96;

  const deliveredRoll = rng();
  const delivered = !isHoldout ? deliveredRoll < deliveryRate : false;

  if (isHoldout) {
    // Control customers are not sent the intervention, only organic baseline return is measured
    const organicComplete = rng() < baselineProb * 0.85;
    const expectedRev = Number(
      intervention.expectedRecoverableRevenue || customer.revenueAtRisk || 14000
    );
    const revenueRecovered = organicComplete
      ? Math.round(expectedRev * (0.78 + rng() * 0.32))
      : 0;

    return {
      delivered: false,
      responded: false,
      booked: organicComplete,
      completed: organicComplete,
      noShow: false,
      revenueRecovered,
      outcomeStatus: organicComplete ? 'Completed' : 'No Response',
      probabilityUsed: Number(baselineProb.toFixed(4)),
    };
  }

  if (!delivered) {
    return {
      delivered: false,
      responded: false,
      booked: false,
      completed: false,
      noShow: false,
      revenueRecovered: 0,
      outcomeStatus: customer.optOut ? 'Opted Out' : 'No Response',
      probabilityUsed: 0,
    };
  }

  const totalBookingProb = clamp(
    (baselineProb + incrementalProb * channelBoost + controlledJitter) * 1.15,
    0.05,
    0.85
  );
  const responseProb = clamp(totalBookingProb + 0.18, 0.15, 0.92);

  const responded = rng() < responseProb;
  const booked = responded && rng() < totalBookingProb / responseProb;

  let noShow = false;
  let completed = false;
  if (booked) {
    const noShowProb =
      intervention.interventionType === 'Pickup & Delivery'
        ? 0.06
        : customer.riskBand === 'High'
          ? 0.16
          : 0.1;
    noShow = rng() < noShowProb;
    completed = !noShow;
  }

  const baseRevenue = Number(
    intervention.expectedRecoverableRevenue ||
      customer.forecastAnnualRevenue * 0.6 ||
      15000
  );
  const revenueRecovered = completed
    ? Math.round(baseRevenue * (0.82 + rng() * 0.34))
    : 0;

  let outcomeStatus = 'Delivered';
  if (completed) outcomeStatus = 'Completed';
  else if (noShow) outcomeStatus = 'No-show';
  else if (booked) outcomeStatus = 'Booked';
  else if (responded) outcomeStatus = 'Responded';
  else outcomeStatus = 'No Response';

  return {
    delivered,
    responded,
    booked,
    completed,
    noShow,
    revenueRecovered,
    outcomeStatus,
    probabilityUsed: Number(totalBookingProb.toFixed(4)),
  };
};

const simulateOutcome = async (
  customer,
  vehicle = null,
  intervention = {},
  options = {}
) => {
  const result = computeSimulatedOutcome(customer, vehicle, intervention, options);

  if (options.persist === false) {
    return result;
  }

  const now = new Date();
  let updatedIntervention = intervention;
  if (intervention && intervention.interventionId) {
    const beforeState = {
      decisionStatus: intervention.decisionStatus,
      outcomeStatus: intervention.outcomeStatus,
      revenueRecovered: intervention.revenueRecovered,
    };

    updatedIntervention = await Intervention.findOneAndUpdate(
      { interventionId: intervention.interventionId },
      {
        $set: {
          decisionStatus: 'Sent',
          sentDate: now,
          outcomeStatus: result.outcomeStatus,
          appointmentBooked: result.booked,
          serviceCompleted: result.completed,
          revenueRecovered: result.revenueRecovered,
        },
      },
      { new: true }
    );

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: options.actorId || 'system-simulator',
      actorRole: options.actorRole || 'service_manager',
      action: 'INTERVENTION_SENT_AND_SIMULATED',
      entityType: 'Intervention',
      entityId: intervention.interventionId,
      beforeState,
      afterState: {
        decisionStatus: 'Sent',
        outcomeStatus: result.outcomeStatus,
        appointmentBooked: result.booked,
        serviceCompleted: result.completed,
        revenueRecovered: result.revenueRecovered,
      },
      reason: options.reason || 'Simulated outreach execution',
      ipAddress: options.ipAddress || '',
    });
  }

  if (customer && customer.customerId && result.completed) {
    const newRiskScore = Number(
      clamp((customer.riskScore || 0.5) * 0.42, 0.08, 0.35).toFixed(4)
    );
    const newRiskBand = classifyRiskBand(newRiskScore);
    const prevRisk = customer.riskScore;

    await Customer.findOneAndUpdate(
      { customerId: customer.customerId },
      {
        $set: {
          customerStatus: 'Recovered',
          riskScore: newRiskScore,
          riskBand: newRiskBand,
          revenueAtRisk: Math.round((customer.revenueAtRisk || 0) * 0.35),
        },
        $inc: {
          lifetimeValue: result.revenueRecovered,
        },
      }
    );

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: options.actorId || 'system-simulator',
      actorRole: options.actorRole || 'service_manager',
      action: 'CUSTOMER_RECOVERED',
      entityType: 'Customer',
      entityId: customer.customerId,
      beforeState: {
        customerStatus: customer.customerStatus,
        riskScore: prevRisk,
        riskBand: customer.riskBand,
      },
      afterState: {
        customerStatus: 'Recovered',
        riskScore: newRiskScore,
        riskBand: newRiskBand,
        revenueRecovered: result.revenueRecovered,
      },
      reason: 'Service completed following recovery intervention',
      ipAddress: options.ipAddress || '',
    });
  }

  return {
    ...result,
    intervention: updatedIntervention,
  };
};

module.exports = {
  computeSimulatedOutcome,
  simulateOutcome,
};
