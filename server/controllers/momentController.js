const { v4: uuidv4 } = require('uuid');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const CampaignResponse = require('../models/CampaignResponse');
const Intervention = require('../models/Intervention');
const Dealership = require('../models/Dealership');
const AuditLog = require('../models/AuditLog');
const { ROLES } = require('../config/constants');
const { getDealershipScopeFilter } = require('../utils/dealershipScope');
const logisticRiskTrainer = require('../services/logisticRiskTrainer');
const {
  TRIGGER_WINDOWS,
  SUPPORTED_SIMULATION_EVENTS,
  DEFAULT_PLAYBOOK_RULES,
  evaluateCustomerMoment,
  simulateLiveEvent,
} = require('../services/momentEngine');

const loadCustomerContextMap = async (customers) => {
  const customerIds = customers.map((c) => c.customerId);
  const dealershipIds = [...new Set(customers.map((c) => c.dealershipId).filter(Boolean))];

  const [vehicles, orders, appointments, responses, dealerships] = await Promise.all([
    Vehicle.find({ customerId: { $in: customerIds } })
      .select('vehicleId customerId make model modelYear purchaseDate currentMileage warrantyEndDate vehicleSegment')
      .lean(),
    ServiceOrder.find({ customerId: { $in: customerIds } })
      .select('customerId serviceDate serviceStatus mileageAtService totalRevenue recommendedWorkDeclined customerSatisfactionScore')
      .sort({ serviceDate: -1 })
      .lean(),
    Appointment.find({ customerId: { $in: customerIds } })
      .select('customerId scheduledDate appointmentStatus noShowFlag')
      .sort({ scheduledDate: -1 })
      .lean(),
    CampaignResponse.find({ customerId: { $in: customerIds } })
      .select('customerId sentDate delivered opened clicked replied appointmentBooked serviceCompleted')
      .lean(),
    Dealership.find({ dealershipId: { $in: dealershipIds } }).lean(),
  ]);

  const vehicleMap = new Map();
  for (const v of vehicles) {
    if (!vehicleMap.has(v.customerId)) vehicleMap.set(v.customerId, v);
  }
  const ordersMap = new Map();
  for (const o of orders) {
    if (!ordersMap.has(o.customerId)) ordersMap.set(o.customerId, []);
    ordersMap.get(o.customerId).push(o);
  }
  const apptMap = new Map();
  for (const a of appointments) {
    if (!apptMap.has(a.customerId)) apptMap.set(a.customerId, []);
    apptMap.get(a.customerId).push(a);
  }
  const respMap = new Map();
  for (const r of responses) {
    if (!respMap.has(r.customerId)) respMap.set(r.customerId, []);
    respMap.get(r.customerId).push(r);
  }
  const dealerMap = new Map(dealerships.map((d) => [d.dealershipId, d]));

  return { vehicleMap, ordersMap, apptMap, respMap, dealerMap };
};

/**
 * GET /api/v1/moments
 * Returns moment-classified customer queue (paginated), trigger window summary, and playbook rules.
 */
exports.getMomentsOverview = async (req, res, next) => {
  try {
    const scopeFilter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    const windowFilter = req.query.window;
    const channelFilter = req.query.channel;
    const searchQuery = String(req.query.q || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 10));

    const customers = await Customer.find(scopeFilter)
      .select('customerId firstName lastName city dealershipId customerSegment preferredChannel marketingConsent optOut manualSuppression riskScore riskBand revenueAtRisk upliftSegment acquisitionDate forecastAnnualRevenue')
      .sort({ riskScore: -1, revenueAtRisk: -1 })
      .limit(1500)
      .lean();

    const { vehicleMap, ordersMap, apptMap, respMap, dealerMap } =
      await loadCustomerContextMap(customers);
    const customerMap = new Map(customers.map((customer) => [customer.customerId, customer]));
    const referenceDate = new Date();

    const windowCounts = {
      [TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT]: { count: 0, revenueAtRisk: 0 },
      [TRIGGER_WINDOWS.DUE_NOW]: { count: 0, revenueAtRisk: 0 },
      [TRIGGER_WINDOWS.WIN_BACK_WINDOW]: { count: 0, revenueAtRisk: 0 },
      [TRIGGER_WINDOWS.CRITICAL_LAPSE]: { count: 0, revenueAtRisk: 0 },
      [TRIGGER_WINDOWS.EARLY_WATCH]: { count: 0, revenueAtRisk: 0 },
    };

    const channelBreakdown = {
      WhatsApp: 0,
      'Phone Call': 0,
      SMS: 0,
      Email: 0,
      Suppressed: 0,
    };

    let actionableNowCount = 0;
    const evaluated = [];

    for (const c of customers) {
      const vehicle = vehicleMap.get(c.customerId) || null;
      const moment = evaluateCustomerMoment({
        customer: c,
        vehicle,
        serviceOrders: ordersMap.get(c.customerId) || [],
        appointments: apptMap.get(c.customerId) || [],
        campaignResponses: respMap.get(c.customerId) || [],
        referenceDate,
        dealership: dealerMap.get(c.dealershipId) || null,
        includeRecommendations: false,
      });

      if (windowCounts[moment.triggerWindow]) {
        windowCounts[moment.triggerWindow].count += 1;
        windowCounts[moment.triggerWindow].revenueAtRisk += Number(c.revenueAtRisk || 0);
      }

      const recChannel = moment.optimalTiming?.recommendedChannel || 'WhatsApp';
      if (moment.isSuppressed || recChannel === 'Suppressed') {
        channelBreakdown.Suppressed += 1;
      } else if (Object.prototype.hasOwnProperty.call(channelBreakdown, recChannel)) {
        channelBreakdown[recChannel] += 1;
      }

      if (!moment.isSuppressed && moment.optimalTiming?.timingAction === 'Trigger Now') {
        actionableNowCount += 1;
      }

      const fullName = `${c.firstName} ${c.lastName}`.trim();
      const vehicleStr = vehicle
        ? `${vehicle.modelYear || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim()
        : '';

      const matchesWindow =
        !windowFilter || windowFilter === 'all' || moment.triggerWindow === windowFilter;
      const matchesChannel =
        !channelFilter || channelFilter === 'all' || recChannel === channelFilter;
      const matchesSearch =
        !searchQuery ||
        fullName.toLowerCase().includes(searchQuery) ||
        c.customerId.toLowerCase().includes(searchQuery) ||
        vehicleStr.toLowerCase().includes(searchQuery) ||
        (c.customerSegment || '').toLowerCase().includes(searchQuery);

      if (matchesWindow && matchesChannel && matchesSearch) {
        evaluated.push({
          customerId: c.customerId,
          firstName: c.firstName,
          lastName: c.lastName,
          name: fullName,
          city: c.city,
          dealershipId: c.dealershipId,
          customerSegment: c.customerSegment,
          preferredChannel: c.preferredChannel,
          riskScore: c.riskScore,
          riskBand: c.riskBand,
          revenueAtRisk: c.revenueAtRisk,
          upliftSegment: c.upliftSegment,
          vehicle: vehicle
            ? {
                vehicleId: vehicle.vehicleId,
                make: vehicle.make,
                model: vehicle.model,
                modelYear: vehicle.modelYear,
                currentMileage: vehicle.currentMileage,
              }
            : null,
          ...moment,
        });
      }
    }

    evaluated.sort(
      (a, b) => b.urgencyScore - a.urgencyScore || (b.revenueAtRisk || 0) - (a.revenueAtRisk || 0)
    );

    const total = evaluated.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const paginatedQueue = evaluated.slice(startIdx, startIdx + limit).map((row) => {
      const customer = customerMap.get(row.customerId);
      const detailedMoment = evaluateCustomerMoment({
        customer,
        vehicle: vehicleMap.get(row.customerId) || null,
        serviceOrders: ordersMap.get(row.customerId) || [],
        appointments: apptMap.get(row.customerId) || [],
        campaignResponses: respMap.get(row.customerId) || [],
        referenceDate,
        dealership: dealerMap.get(customer.dealershipId) || null,
      });
      return { ...row, ...detailedMoment };
    });

    res.json({
      summary: {
        totalEvaluated: customers.length,
        actionableNowCount,
        referenceDate: referenceDate.toISOString(),
        windows: windowCounts,
        channelBreakdown,
      },
      playbooks: DEFAULT_PLAYBOOK_RULES,
      queue: paginatedQueue,
      pagination: {
        total,
        page: safePage,
        limit,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/moments/simulate
 * Simulates an event scenario for a customer and returns a before/after moment evaluation.
 */
exports.simulateEvent = async (req, res, next) => {
  try {
    const { customerId, eventType } = req.body || {};
    if (typeof customerId !== 'string' || !customerId.trim() || !eventType) {
      return res.status(400).json({ message: 'A customerId and eventType are required.' });
    }
    if (!SUPPORTED_SIMULATION_EVENTS.includes(eventType)) {
      return res.status(400).json({
        message: `Unsupported eventType. Choose one of: ${SUPPORTED_SIMULATION_EVENTS.join(', ')}.`,
      });
    }

    const normalizedCustomerId = customerId.trim();
    const scopeFilter = getDealershipScopeFilter(req.user);
    const customer = await Customer.findOne({ customerId: normalizedCustomerId, ...scopeFilter }).lean();
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found in your dealership scope.' });
    }

    const [vehicle, orders, appointments, responses, dealership, modelArtifact] = await Promise.all([
      Vehicle.findOne({ customerId: customer.customerId }).lean(),
      ServiceOrder.find({ customerId: customer.customerId }).sort({ serviceDate: -1 }).lean(),
      Appointment.find({ customerId: customer.customerId }).sort({ scheduledDate: -1 }).lean(),
      CampaignResponse.find({ customerId: customer.customerId }).lean(),
      Dealership.findOne({ dealershipId: customer.dealershipId }).lean(),
      logisticRiskTrainer.getLatestArtifact(customer.dataOrigin || 'unknown'),
    ]);
    const referenceDate = new Date();

    const result = simulateLiveEvent({
      eventType,
      customer,
      vehicle,
      serviceOrders: orders,
      appointments,
      campaignResponses: responses,
      dealership,
      referenceDate,
      modelArtifact,
    });

    res.json({
      customer: {
        customerId: customer.customerId,
        name: `${customer.firstName} ${customer.lastName}`.trim(),
        customerSegment: customer.customerSegment,
        preferredChannel: customer.preferredChannel,
        vehicle: vehicle
          ? `${vehicle.modelYear || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim()
          : 'Vehicle',
      },
      simulation: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/moments/sweep
 * Runs enabled trigger playbooks across eligible customers and queues draft interventions.
 */
exports.runPlaybookSweep = async (req, res, next) => {
  try {
    const body = req.body || {};
    const enabledRuleIds = body.enabledRuleIds === undefined
      ? DEFAULT_PLAYBOOK_RULES.map((rule) => rule.id)
      : body.enabledRuleIds;
    const maxToQueue = body.maxToQueue === undefined ? 10 : Number(body.maxToQueue);
    if (!Array.isArray(enabledRuleIds) || enabledRuleIds.some((id) => typeof id !== 'string')) {
      return res.status(400).json({ message: 'enabledRuleIds must be an array of rule IDs.' });
    }
    if (!Number.isInteger(maxToQueue) || maxToQueue < 1 || maxToQueue > 25) {
      return res.status(400).json({ message: 'maxToQueue must be a whole number from 1 to 25.' });
    }
    const allowedRuleIds = new Set(DEFAULT_PLAYBOOK_RULES.map((rule) => rule.id));
    if (enabledRuleIds.some((id) => !allowedRuleIds.has(id))) {
      return res.status(400).json({ message: 'enabledRuleIds contains an unknown playbook rule.' });
    }
    const scopeFilter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const activeRules = DEFAULT_PLAYBOOK_RULES.filter((r) => enabledRuleIds.includes(r.id));
    if (activeRules.length === 0) {
      return res.status(400).json({ message: 'Select at least one enabled playbook rule to run a sweep.' });
    }

    const customers = await Customer.find({
      ...scopeFilter,
      marketingConsent: true,
      optOut: false,
      manualSuppression: false,
    })
      .sort({ riskScore: -1, revenueAtRisk: -1 })
      .limit(500)
      .lean();

    const { vehicleMap, ordersMap, apptMap, respMap, dealerMap } =
      await loadCustomerContextMap(customers);
    const referenceDate = new Date();

    const queued = [];
    const cap = maxToQueue;

    for (const c of customers) {
      if (queued.length >= cap) break;
      const vehicle = vehicleMap.get(c.customerId) || null;
      if (!vehicle) continue;

      const moment = evaluateCustomerMoment({
        customer: c,
        vehicle,
        serviceOrders: ordersMap.get(c.customerId) || [],
        appointments: apptMap.get(c.customerId) || [],
        campaignResponses: respMap.get(c.customerId) || [],
        referenceDate,
        dealership: dealerMap.get(c.dealershipId) || null,
      });

      const matchedRule = activeRules.find(
        (rule) =>
          (rule.windowTarget === moment.triggerWindow ||
            (rule.id === 'RULE_NO_SHOW_RECOVERY' &&
              moment.activeTriggers.some((t) => t.code === 'NO_SHOW_RECOVERY')) ||
            (rule.id === 'RULE_WARRANTY_CLIFF' &&
              moment.activeTriggers.some((t) => t.code === 'WARRANTY_EXPIRY_CLIFF')) ||
            (rule.id === 'RULE_FATIGUE_ESCALATION' &&
              moment.activeTriggers.some((t) => t.code === 'REMINDER_FATIGUE_ESCALATION'))) &&
          Number(c.riskScore || 0) >= rule.minRiskScore
      );

      if (!matchedRule || !moment.topRecommendation) continue;

      const existingPending = await Intervention.findOne({
        customerId: c.customerId,
        decisionStatus: { $in: ['Recommended', 'Pending Approval', 'Approved'] },
      }).lean();

      if (existingPending) continue;

      const rec =
        moment.rankedRecommendations?.find(
          (recommendation) => recommendation.interventionType === matchedRule.recommendedOffer
        ) || moment.topRecommendation;
      const interventionDoc = await Intervention.create({
        interventionId: `INT-MOM-${uuidv4().slice(0, 8).toUpperCase()}`,
        customerId: c.customerId,
        vehicleId: vehicle.vehicleId,
        dealershipId: c.dealershipId,
        interventionType: rec.interventionType,
        channel:
          moment.optimalTiming?.recommendedChannel === 'Suppressed'
            ? rec.channel
            : moment.optimalTiming?.recommendedChannel || rec.channel,
        offerCost: rec.offerCost || 0,
        baselineRecoveryProbability: rec.baselineRecoveryProbability || 0,
        incrementalRecoveryProbability: rec.incrementalRecoveryProbability || 0,
        expectedRecoverableRevenue: rec.expectedRecoverableRevenue || 0,
        expectedValueAfterCost: rec.expectedValueAfterCost || 0,
        recommendedRank: 1,
        decisionStatus: 'Pending Approval',
        recommendedReason: `[${matchedRule.name}] ${moment.optimalTiming?.sendTimingLabel} — ${rec.recommendedReason}`,
        outreachDraft: moment.outreachPreview || null,
      });

      queued.push({
        interventionId: interventionDoc.interventionId,
        customerId: c.customerId,
        customerName: `${c.firstName} ${c.lastName}`.trim(),
        ruleName: matchedRule.name,
        triggerWindow: moment.triggerWindow,
        sendTimingLabel: moment.optimalTiming?.sendTimingLabel,
        interventionType: rec.interventionType,
        expectedValueAfterCost: rec.expectedValueAfterCost,
      });
    }

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user?.userId || req.user?._id?.toString() || 'system',
      actorRole: req.user?.role || ROLES.SERVICE_MANAGER,
      action: 'MOMENT_PLAYBOOK_SWEEP',
      entityType: 'Intervention',
      entityId: `SWEEP-${queued.length}`,
      afterState: {
        enabledRuleIds,
        queuedCount: queued.length,
        queuedIds: queued.map((q) => q.interventionId),
      },
      reason: `Triggered moment playbook sweep across ${enabledRuleIds.length} active rule(s).`,
    });

    res.json({
      queuedCount: queued.length,
      queued,
      message:
        queued.length > 0
          ? `Moment sweep queued ${queued.length} consent-verified win-back drafts for advisor/manager approval.`
          : 'No new unqueued customers matched the selected rules right now.',
    });
  } catch (err) {
    next(err);
  }
};

