const { scoreCustomer } = require('./riskEngine');
const { evaluateCustomer: evaluateRecommendations } = require('./recommendationEngine');
const { calculateRevenueAtRisk } = require('./revenueEngine');
const { generateMessage } = require('./outreachEngine');

const TRIGGER_WINDOWS = {
  PRE_DUE_SWEET_SPOT: 'Pre-Due Sweet Spot',
  DUE_NOW: 'Due Now',
  WIN_BACK_WINDOW: 'Win-Back Window',
  CRITICAL_LAPSE: 'Critical Lapse',
  EARLY_WATCH: 'Early Watch',
};
const SUPPORTED_SIMULATION_EVENTS = [
  'NO_SHOW',
  'ODOMETER_DUE',
  'WARRANTY_EXPIRING',
  'REMINDER_IGNORED',
];

const DEFAULT_PLAYBOOK_RULES = [
  {
    id: 'RULE_PRE_DUE_INTERCEPT',
    name: 'Pre-Due High-Risk Intercept',
    description:
      'Flags consented customers 1–14 days before the estimated due date when the recorded risk score is at least 60%.',
    windowTarget: TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT,
    minRiskScore: 0.6,
    recommendedOffer: 'Pickup & Delivery',
    enabled: true,
  },
  {
    id: 'RULE_NO_SHOW_RECOVERY',
    name: 'Recent No-Show Follow-Up',
    description:
      'Flags customers with a no-show appointment recorded in the past 30 days for follow-up review.',
    windowTarget: TRIGGER_WINDOWS.DUE_NOW,
    minRiskScore: 0.45,
    recommendedOffer: 'Pickup & Delivery',
    enabled: true,
  },
  {
    id: 'RULE_WARRANTY_CLIFF',
    name: 'Warranty Expiry Cliff Shield',
    description:
      'Flags vehicles whose warranty expired within the past 90 days for a retention-offer review.',
    windowTarget: TRIGGER_WINDOWS.WIN_BACK_WINDOW,
    minRiskScore: 0.5,
    recommendedOffer: 'Service Discount',
    enabled: true,
  },
  {
    id: 'RULE_FATIGUE_ESCALATION',
    name: 'Reminder Fatigue Channel Escalation',
    description:
      'Suggests advisor review when at least two recorded reminders have no open, click, reply, or booking event.',
    windowTarget: TRIGGER_WINDOWS.WIN_BACK_WINDOW,
    minRiskScore: 0.55,
    recommendedOffer: 'Advisor Personal Call',
    enabled: true,
  },
];

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const daysBetween = (dateA, dateB) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  return (new Date(dateB).getTime() - new Date(dateA).getTime()) / msPerDay;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + Math.round(days));
  return d;
};

const isWithinPastDays = (value, referenceDate, days) => {
  const eventTime = new Date(value).getTime();
  const referenceTime = new Date(referenceDate).getTime();
  return Number.isFinite(eventTime) && eventTime <= referenceTime && eventTime >= referenceTime - days * 24 * 60 * 60 * 1000;
};

const classifyTriggerWindow = (daysUntilDue) => {
  if (daysUntilDue > 14) return TRIGGER_WINDOWS.EARLY_WATCH;
  if (daysUntilDue >= 0) return TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT;
  if (daysUntilDue >= -14) return TRIGGER_WINDOWS.DUE_NOW;
  if (daysUntilDue >= -45) return TRIGGER_WINDOWS.WIN_BACK_WINDOW;
  return TRIGGER_WINDOWS.CRITICAL_LAPSE;
};

const computeOptimalSendWindow = (customer, triggerWindow, ignoredReminders = 0) => {
  const preferredChannel = customer?.preferredChannel || 'WhatsApp';

  if (customer?.marketingConsent !== true || customer?.optOut === true || customer?.manualSuppression === true) {
    return {
      recommendedChannel: 'Suppressed',
      sendTimingLabel: 'Do Not Contact',
      rationale: 'Marketing consent is not explicitly confirmed, or the customer is opted out or manually suppressed.',
      timingAction: 'Suppressed',
    };
  }

  // Channel escalation on reminder fatigue
  let recommendedChannel = preferredChannel;
  if (ignoredReminders >= 2 && preferredChannel !== 'Phone Call') {
    recommendedChannel = 'Phone Call';
  }

  let sendTimingLabel = 'Review when the customer enters the pre-due window';
  let rationale = 'Rule-based guidance from estimated service due date, recorded channel preference, and recent interactions; no send-time optimization data is available.';

  if (triggerWindow === TRIGGER_WINDOWS.DUE_NOW || triggerWindow === TRIGGER_WINDOWS.WIN_BACK_WINDOW) {
    sendTimingLabel = 'Review for follow-up now';
    rationale = `The customer is in the ${triggerWindow.toLowerCase()}. This is a review recommendation, not an automated send schedule.`;
  } else if (triggerWindow === TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT) {
    sendTimingLabel = 'Review before estimated service due date';
    rationale = 'The customer is within 14 days of an estimated service due date. The due date is inferred from service history.';
  } else if (triggerWindow === TRIGGER_WINDOWS.CRITICAL_LAPSE) {
    sendTimingLabel = 'Manager review recommended';
    rationale = 'The estimated service date is more than 45 days past due; confirm the service history before considering outreach.';
  } else {
    sendTimingLabel = 'Review again at T-14 days';
    rationale = 'The estimated service due date is more than 14 days away; this rule suggests waiting before a follow-up review.';
  }

  const timingAction =
    triggerWindow === TRIGGER_WINDOWS.EARLY_WATCH
      ? 'Watch / Hold'
      : triggerWindow === TRIGGER_WINDOWS.DUE_NOW || triggerWindow === TRIGGER_WINDOWS.WIN_BACK_WINDOW
        ? 'Trigger Now'
        : 'Review Before Due';

  return {
    recommendedChannel,
    sendTimingLabel,
    rationale,
    timingAction,
  };
};

/**
 * Evaluate the "Right Moment" & active trigger signals for a single customer.
 */
const evaluateCustomerMoment = ({
  customer,
  vehicle = null,
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  referenceDate = new Date(),
  dealership = null,
  includeRecommendations = true,
}) => {
  const now = new Date(referenceDate);
  const completedOrders = (serviceOrders || [])
    .filter((o) => !o.serviceStatus || o.serviceStatus === 'Completed')
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate));

  const latestOrder = completedOrders[0] || null;
  const purchaseDate = vehicle?.purchaseDate || customer?.acquisitionDate || now;
  const lastServiceDate = latestOrder ? new Date(latestOrder.serviceDate) : new Date(purchaseDate);

  // Average service interval in days (default 180 days / 6 months)
  let avgIntervalDays = 180;
  if (completedOrders.length >= 2) {
    const oldest = new Date(completedOrders[completedOrders.length - 1].serviceDate);
    const span = Math.max(60, daysBetween(oldest, lastServiceDate));
    avgIntervalDays = clamp(Math.round(span / (completedOrders.length - 1)), 90, 270);
  }

  const nextServiceDueDate = addDays(lastServiceDate, avgIntervalDays);
  const daysUntilDue = Math.round(daysBetween(now, nextServiceDueDate));

  const currentMileage = Number(vehicle?.currentMileage || 0);
  const mileageAtLastService = Number(latestOrder?.mileageAtService || 0);
  const kmSinceLastService = Math.max(0, currentMileage - mileageAtLastService);
  const kmUntilDue = Math.round(10000 - kmSinceLastService);

  // Effective due days considers mileage-based urgency too
  const effectiveDaysUntilDue =
    kmUntilDue <= 0 ? Math.min(daysUntilDue, -1) : kmUntilDue <= 1000 ? Math.min(daysUntilDue, 7) : daysUntilDue;

  const triggerWindow = classifyTriggerWindow(effectiveDaysUntilDue);

  const noShowCount = (appointments || []).filter(
    (appointment) =>
      (appointment.appointmentStatus === 'No-show' || appointment.noShowFlag === true) &&
      isWithinPastDays(appointment.scheduledDate, now, 30)
  ).length;
  const ignoredReminders = (campaignResponses || []).filter(
    (response) =>
      response.delivered !== false &&
      !response.opened &&
      !response.clicked &&
      !response.replied &&
      !response.appointmentBooked &&
      isWithinPastDays(response.sentDate, now, 30)
  ).length;

  const warrantyDaysRemaining = vehicle?.warrantyEndDate
    ? Math.round(daysBetween(now, vehicle.warrantyEndDate))
    : null;

  const riskScore = Number(customer?.riskScore ?? 0);

  // Detect active trigger signals
  const activeTriggers = [];
  if (triggerWindow === TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT && riskScore >= 0.5) {
    activeTriggers.push({
      code: 'PRE_DUE_SWEET_SPOT',
      label: 'Pre-Due Sweet Spot',
      severity: 'high',
      detail: `Estimated service due date is in ${Math.max(0, effectiveDaysUntilDue)} days.`,
    });
  }
  if (noShowCount > 0) {
    activeTriggers.push({
      code: 'NO_SHOW_RECOVERY',
      label: 'Missed Appointment Recovery',
      severity: 'critical',
      detail: `${noShowCount} no-show appointment(s) detected — instant convenience win-back recommended.`,
    });
  }
  if (warrantyDaysRemaining !== null && warrantyDaysRemaining <= 30 && warrantyDaysRemaining >= -90) {
    activeTriggers.push({
      code: 'WARRANTY_EXPIRY_CLIFF',
      label: 'Warranty Expiry Cliff',
      severity: 'high',
      detail:
        warrantyDaysRemaining >= 0
          ? `Warranty expires in ${warrantyDaysRemaining} days.`
            : `Warranty expired ${Math.abs(warrantyDaysRemaining)} days ago.`,
    });
  }
  if (ignoredReminders >= 2) {
    activeTriggers.push({
      code: 'REMINDER_FATIGUE_ESCALATION',
      label: 'Reminder Fatigue Escalation',
      severity: 'medium',
      detail: `${ignoredReminders} reminders ignored — escalate to Advisor Personal Call or Pickup & Delivery.`,
    });
  }
  if (kmUntilDue <= 500) {
    activeTriggers.push({
      code: 'ODOMETER_MILESTONE',
      label: '10,000 km Odometer Milestone',
      severity: 'high',
      detail:
        kmUntilDue <= 0
          ? `Overdue by ${Math.abs(kmUntilDue).toLocaleString('en-IN')} km since last service.`
          : `Only ${kmUntilDue.toLocaleString('en-IN')} km remaining until scheduled interval.`,
    });
  }

  // Urgency Score (0-100)
  let urgencyBase = riskScore * 60;
  if (triggerWindow === TRIGGER_WINDOWS.DUE_NOW) urgencyBase += 28;
  else if (triggerWindow === TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT) urgencyBase += 24;
  else if (triggerWindow === TRIGGER_WINDOWS.WIN_BACK_WINDOW) urgencyBase += 22;
  else if (triggerWindow === TRIGGER_WINDOWS.CRITICAL_LAPSE) urgencyBase += 15;
  urgencyBase += Math.min(15, activeTriggers.length * 6);

  const isSuppressed =
    customer?.marketingConsent !== true ||
    customer?.optOut === true ||
    customer?.manualSuppression === true;

  const urgencyScore = isSuppressed ? 0 : Math.round(clamp(urgencyBase, 0, 100));

  const optimalTiming = computeOptimalSendWindow(customer, triggerWindow, ignoredReminders);

  const recResult = includeRecommendations
    ? evaluateRecommendations(customer, vehicle, serviceOrders, appointments, campaignResponses)
    : null;
  const topRecommendation = recResult?.topRecommendation || null;

  const outreachPreview = includeRecommendations && !isSuppressed && topRecommendation
    ? generateMessage(customer, vehicle, topRecommendation, dealership)
    : null;

  return {
    customerId: customer?.customerId,
    nextServiceDueDate: nextServiceDueDate.toISOString(),
    daysUntilDue: effectiveDaysUntilDue,
    kmUntilDue,
    avgIntervalDays,
    triggerWindow,
    urgencyScore,
    activeTriggers,
    optimalTiming,
    topRecommendation,
    outreachPreview,
    rankedRecommendations: recResult?.rankedInterventions || [],
    isSuppressed,
  };
};

/**
 * Simulate a live dealership event on a customer to demonstrate real-time
 * risk re-scoring, trigger activation, offer selection, and send-moment shift.
 */
const simulateLiveEvent = ({
  eventType,
  customer,
  vehicle = null,
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  dealership = null,
  referenceDate = new Date(),
  modelArtifact = null,
}) => {
  if (!SUPPORTED_SIMULATION_EVENTS.includes(eventType)) {
    throw new RangeError(`Unsupported simulation event: ${eventType}`);
  }
  const beforeRisk = scoreCustomer(
    customer,
    vehicle,
    serviceOrders,
    appointments,
    campaignResponses,
    referenceDate,
    modelArtifact
  );
  const beforeMoment = evaluateCustomerMoment({
    customer: { ...customer, riskScore: beforeRisk.score, riskBand: beforeRisk.band },
    vehicle,
    serviceOrders,
    appointments,
    campaignResponses,
    referenceDate,
    dealership,
  });

  // Clone mutable copies for simulation
  const simCustomer = { ...(customer?.toObject ? customer.toObject() : customer) };
  const simVehicle = vehicle ? { ...(vehicle?.toObject ? vehicle.toObject() : vehicle) } : null;
  const simAppointments = [...(appointments || [])];
  const simResponses = [...(campaignResponses || [])];

  let eventLabel = '';
  let eventDescription = '';

  switch (eventType) {
    case 'NO_SHOW':
      eventLabel = 'Simulated Appointment No-Show';
      eventDescription = 'A no-show event was added to this scenario only; no appointment record was changed.';
      simAppointments.push({
        appointmentStatus: 'No-show',
        noShowFlag: true,
        scheduledDate: referenceDate,
      });
      break;
    case 'ODOMETER_DUE':
      eventLabel = 'Simulated Odometer Alert';
      eventDescription = 'A simulated odometer reading crossed the configured service-mileage interval; no telematics feed is connected.';
      if (simVehicle) {
        const lastKm = serviceOrders?.[0]?.mileageAtService || Math.max(0, (simVehicle.currentMileage || 20000) - 8000);
        simVehicle.currentMileage = lastKm + 10850;
      }
      break;
    case 'WARRANTY_EXPIRING':
      eventLabel = 'Simulated Warranty Expiry Alert';
      eventDescription = 'A warranty-expiry event was added to this scenario only; no vehicle record was changed.';
      if (simVehicle) {
        simVehicle.warrantyEndDate = addDays(referenceDate, 12);
      }
      break;
    case 'REMINDER_IGNORED':
      eventLabel = 'Simulated Ignored Reminders';
      eventDescription = 'Two ignored reminders were added to this scenario only; no campaign record was changed.';
      simResponses.push(
        { sentDate: referenceDate, delivered: true, opened: false, clicked: false, replied: false, appointmentBooked: false },
        { sentDate: referenceDate, delivered: true, opened: false, clicked: false, replied: false, appointmentBooked: false }
      );
      break;
  }

  const afterRisk = scoreCustomer(
    simCustomer,
    simVehicle,
    serviceOrders,
    simAppointments,
    simResponses,
    referenceDate,
    modelArtifact
  );

  const revenueEval = calculateRevenueAtRisk(
    { ...simCustomer, riskScore: afterRisk.score },
    simVehicle,
    serviceOrders
  );

  const updatedCustomer = {
    ...simCustomer,
    riskScore: afterRisk.score,
    riskBand: afterRisk.band,
    revenueAtRisk: revenueEval.revenueAtRisk,
    forecastAnnualRevenue: revenueEval.forecastAnnualRevenue,
  };

  const afterMoment = evaluateCustomerMoment({
    customer: updatedCustomer,
    vehicle: simVehicle,
    serviceOrders,
    appointments: simAppointments,
    campaignResponses: simResponses,
    referenceDate,
    dealership,
  });

  return {
    eventType,
    eventLabel,
    eventDescription,
    before: {
      riskScore: beforeRisk.score,
      riskBand: beforeRisk.band,
      modelSource: beforeRisk.modelSource,
      modelVersion: beforeRisk.modelVersion,
      triggerWindow: beforeMoment.triggerWindow,
      urgencyScore: beforeMoment.urgencyScore,
      topOffer: beforeMoment.topRecommendation?.interventionType || null,
      expectedValueAfterCost: beforeMoment.topRecommendation?.expectedValueAfterCost || 0,
      sendTimingLabel: beforeMoment.optimalTiming?.sendTimingLabel,
    },
    after: {
      riskScore: afterRisk.score,
      riskBand: afterRisk.band,
      modelSource: afterRisk.modelSource,
      modelVersion: afterRisk.modelVersion,
      revenueAtRisk: revenueEval.revenueAtRisk,
      triggerWindow: afterMoment.triggerWindow,
      urgencyScore: afterMoment.urgencyScore,
      activeTriggers: afterMoment.activeTriggers,
      topRecommendation: afterMoment.topRecommendation,
      optimalTiming: afterMoment.optimalTiming,
      outreachPreview: afterMoment.outreachPreview,
      topDrivers: afterRisk.topDrivers || [],
    },
  };
};

module.exports = {
  TRIGGER_WINDOWS,
  SUPPORTED_SIMULATION_EVENTS,
  DEFAULT_PLAYBOOK_RULES,
  evaluateCustomerMoment,
  simulateLiveEvent,
  classifyTriggerWindow,
};
