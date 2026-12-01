const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Intervention = require('../models/Intervention');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const CampaignResponse = require('../models/CampaignResponse');
const Dealership = require('../models/Dealership');
const AuditLog = require('../models/AuditLog');
const { CHANNEL_TYPES, ROLES } = require('../config/constants');
const recommendationEngine = require('../services/recommendationEngine');
const outreachEngine = require('../services/outreachEngine');
const recoverySimulator = require('../services/recoverySimulator');
const { getSettingsConfig } = require('../services/settingsConfig');
const { getDealershipScopeFilter } = require('../utils/dealershipScope');

const normalizeChannel = (channel) => {
  const value = String(channel || '').trim().toLowerCase();
  return CHANNEL_TYPES.find((item) => item.toLowerCase() === value) || null;
};

const normalizeMessages = (messages) => {
  if (!messages || typeof messages !== 'object' || Array.isArray(messages)) return null;

  const result = {};
  for (const channel of ['whatsapp', 'sms']) {
    if (typeof messages[channel] === 'string') {
      result[channel] = messages[channel].trim();
    }
  }

  const email = messages.email;
  if (typeof email === 'string') {
    result.email = { subject: '', body: email.trim() };
  } else if (email && typeof email === 'object' && !Array.isArray(email)) {
    result.email = {
      subject: typeof email.subject === 'string' ? email.subject.trim() : '',
      body: typeof email.body === 'string' ? email.body.trim() : '',
    };
  }

  return result;
};

const hasMessageForChannel = (messages, channel) => {
  if (channel === 'Email') {
    return Boolean(messages?.email?.body);
  }
  return Boolean(messages?.[channel.toLowerCase()]);
};

const getOutreachEligibility = async (intervention) => {
  const [customer, vehicle, upcomingBooking] = await Promise.all([
    Customer.findOne({ customerId: intervention.customerId }).lean(),
    Vehicle.findOne({ vehicleId: intervention.vehicleId }).lean(),
    Appointment.exists({
      customerId: intervention.customerId,
      appointmentStatus: 'Booked',
      scheduledDate: { $gte: new Date() },
    }),
  ]);

  if (!customer) {
    return { error: { status: 404, message: 'Associated customer not found.' } };
  }
  if (
    customer.manualSuppression === true ||
    customer.optOut !== false ||
    customer.marketingConsent !== true
  ) {
    return {
      error: {
        status: 409,
        message: 'Consent, opt-out, or manual suppression status blocks this outreach.',
      },
    };
  }
  if (upcomingBooking) {
    return {
      error: {
        status: 409,
        code: 'UPCOMING_BOOKING',
        message: 'Customer already has a future booking; win-back outreach is suppressed.',
      },
    };
  }
  if (customer.upliftSegment === 'Negative-response risk') {
    return {
      error: {
        status: 409,
        code: 'NEGATIVE_RESPONSE_RISK',
        message: 'Outreach is blocked for customers with negative-response risk.',
      },
    };
  }

  return { customer, vehicle };
};

const findInterventionByIdentifier = async (identifier, user) => {
  const scopeFilter = getDealershipScopeFilter(user);
  let intervention = await Intervention.findOne({
    ...scopeFilter,
    interventionId: identifier,
  });
  if (!intervention && mongoose.Types.ObjectId.isValid(identifier)) {
    intervention = await Intervention.findOne({ ...scopeFilter, _id: identifier });
  }
  return intervention;
};

const generateRecommendations = async (req, res, next) => {
  try {
    const {
      customerId,
      dealershipId,
      riskBand,
      interventionType,
      limit = 50,
    } = req.body || {};

    if (
      req.user?.role === ROLES.ADVISOR &&
      (!customerId || !req.user?.dealershipId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Advisors need an assigned dealership and may generate one customer recommendation at a time.',
      });
    }

    const query = getDealershipScopeFilter(req.user, dealershipId);
    if (customerId) {
      query.customerId = customerId;
    } else {
      if (riskBand && riskBand !== 'ALL') query.riskBand = riskBand;
      else query.riskBand = { $in: ['High', 'Medium'] };
    }

    const customers = await Customer.find(query)
      .sort({ riskScore: -1, revenueAtRisk: -1 })
      .limit(Math.min(250, Math.max(1, Number(limit) || 50)))
      .lean();

    if (customers.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No matching customers found to generate recommendations.',
        data: [],
      });
    }

    const cids = customers.map((c) => c.customerId);
    const [vehicles, orders, appointments, responses, existingOpen, settings] = await Promise.all([
      Vehicle.find({ customerId: { $in: cids } }).lean(),
      ServiceOrder.find({ customerId: { $in: cids } }).lean(),
      Appointment.find({ customerId: { $in: cids } }).lean(),
      CampaignResponse.find({ customerId: { $in: cids } }).lean(),
      Intervention.find({
        customerId: { $in: cids },
        decisionStatus: { $in: ['Recommended', 'Pending Approval', 'Approved'] },
      })
        .select('customerId')
        .lean(),
      getSettingsConfig(),
    ]);

    const existingSet = new Set(existingOpen.map((i) => i.customerId));
    const vehicleMap = new Map();
    vehicles.forEach((v) => {
      if (!vehicleMap.has(v.customerId)) vehicleMap.set(v.customerId, v);
    });

    const groupByCustomer = (arr) => {
      const m = new Map();
      arr.forEach((item) => {
        if (!m.has(item.customerId)) m.set(item.customerId, []);
        m.get(item.customerId).push(item);
      });
      return m;
    };

    const ordersMap = groupByCustomer(orders);
    const aptsMap = groupByCustomer(appointments);
    const respMap = groupByCustomer(responses);

    const toCreate = [];
    const customerUpdates = [];

    customers.forEach((customer, idx) => {
      if (!customerId && existingSet.has(customer.customerId)) {
        return;
      }

      const vehicle = vehicleMap.get(customer.customerId) || null;
      const evalResult = recommendationEngine.evaluateCustomer(
        customer,
        vehicle,
        ordersMap.get(customer.customerId) || [],
        aptsMap.get(customer.customerId) || [],
        respMap.get(customer.customerId) || [],
        null,
        settings
      );

      const top =
        (interventionType &&
          evalResult.rankedInterventions.find(
            (item) => item.interventionType === interventionType
          )) ||
        evalResult.topRecommendation;
      if (!top) return;

      const decisionStatus = evalResult.suppressed
        ? 'Suppressed'
        : customer.riskBand === 'High'
          ? 'Pending Approval'
          : 'Recommended';

      toCreate.push({
        interventionId: `INT-${uuidv4().slice(0, 8).toUpperCase()}`,
        customerId: customer.customerId,
        vehicleId: vehicle?.vehicleId || 'VEH-UNKNOWN',
        dealershipId: customer.dealershipId,
        interventionType: top.interventionType,
        channel: top.channel,
        offerCost: top.offerCost,
        baselineRecoveryProbability: top.baselineRecoveryProbability,
        incrementalRecoveryProbability: top.incrementalRecoveryProbability,
        expectedRecoverableRevenue: top.expectedRecoverableRevenue,
        expectedValueAfterCost: top.expectedValueAfterCost,
        recommendedRank: top.recommendedRank,
        decisionStatus,
        recommendedReason: evalResult.suppressed
          ? `Suppressed: ${evalResult.suppressionReasons.join('; ')}`
          : top.recommendedReason,
        alternativeActions: evalResult.rankedInterventions.slice(1, 4),
        controlAssignment: 'Treatment',
        createdBy: req.user?.email || 'recommendation-engine',
      });

      customerUpdates.push({
        updateOne: {
          filter: { customerId: customer.customerId },
          update: {
            $set: {
              recommendedAction: top.interventionType,
              upliftSegment: evalResult.upliftSegment,
            },
          },
        },
      });
    });

    const created = toCreate.length
      ? await Intervention.insertMany(toCreate, { ordered: false })
      : [];

    if (customerUpdates.length) {
      await Customer.bulkWrite(customerUpdates);
    }

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'RECOMMENDATIONS_GENERATED',
      entityType: 'Intervention',
      entityId: customerId || dealershipId || 'BATCH',
      afterState: { generatedCount: created.length },
      reason: 'Generated next-best-action recommendations',
      ipAddress: req.ip || '',
    });

    return res.status(201).json({
      success: true,
      message: `Generated ${created.length} recommendation(s).`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
};

const getRecommendations = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    if (req.query.decisionStatus && req.query.decisionStatus !== 'ALL') {
      filter.decisionStatus = req.query.decisionStatus;
    }
    if (req.query.outcomeStatus && req.query.outcomeStatus !== 'ALL') {
      filter.outcomeStatus = req.query.outcomeStatus;
    }
    if (req.query.interventionType && req.query.interventionType !== 'ALL') {
      filter.interventionType = req.query.interventionType;
    }
    if (req.query.channel && req.query.channel !== 'ALL') {
      filter.channel = req.query.channel;
    }
    if (req.query.customerId) {
      filter.customerId = req.query.customerId;
    }
    if (req.query.controlAssignment && req.query.controlAssignment !== 'ALL') {
      filter.controlAssignment = req.query.controlAssignment;
    }

    const [interventions, total] = await Promise.all([
      Intervention.find(filter)
        .sort({ expectedValueAfterCost: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Intervention.countDocuments(filter),
    ]);

    const cids = [...new Set(interventions.map((i) => i.customerId))];
    const vids = [...new Set(interventions.map((i) => i.vehicleId))];

    const [customers, vehicles] = await Promise.all([
      Customer.find({ customerId: { $in: cids } })
        .select('customerId firstName lastName customerSegment riskScore riskBand revenueAtRisk preferredChannel city marketingConsent optOut')
        .lean(),
      Vehicle.find({ vehicleId: { $in: vids } })
        .select('vehicleId make model modelYear vehicleSegment currentMileage')
        .lean(),
    ]);

    const custMap = new Map(customers.map((c) => [c.customerId, c]));
    const vehMap = new Map(vehicles.map((v) => [v.vehicleId, v]));

    const enriched = interventions.map((item) => ({
      ...item,
      customer: custMap.get(item.customerId) || null,
      vehicle: vehMap.get(item.vehicleId) || null,
    }));

    return res.status(200).json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getRecommendation = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id, req.user);
    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Intervention not found.',
      });
    }

    const [customer, vehicle, dealership] = await Promise.all([
      Customer.findOne({ customerId: intervention.customerId }).lean(),
      Vehicle.findOne({ vehicleId: intervention.vehicleId }).lean(),
      Dealership.findOne({ dealershipId: intervention.dealershipId }).lean(),
    ]);

    const outreachPreview = customer
      ? outreachEngine.generateMessage(customer, vehicle, intervention, dealership)
      : null;

    return res.status(200).json({
      success: true,
      data: {
        ...intervention.toObject(),
        customer,
        vehicle,
        dealership,
        outreachPreview,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const approve = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id, req.user);
    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Intervention not found.',
      });
    }

    if (intervention.decisionStatus === 'Suppressed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve a suppressed intervention.',
      });
    }

    if (['Sent', 'Rejected', 'Expired'].includes(intervention.decisionStatus)) {
      return res.status(409).json({
        success: false,
        message: `Cannot approve an intervention with status "${intervention.decisionStatus}".`,
      });
    }

    const eligibility = await getOutreachEligibility(intervention);
    if (eligibility.error) {
      return res.status(eligibility.error.status).json({
        success: false,
        ...(eligibility.error.code ? { code: eligibility.error.code } : {}),
        message: eligibility.error.message,
      });
    }

    const channel = normalizeChannel(
      req.body.channel || intervention.outreachDraft?.channel || intervention.channel
    );
    if (!channel) {
      return res.status(400).json({
        success: false,
        message: 'Select a valid outreach channel before approval.',
      });
    }

    const messages = req.body.messages
      ? normalizeMessages(req.body.messages)
      : intervention.outreachDraft?.messages || null;
    if (!messages || !hasMessageForChannel(messages, channel)) {
      return res.status(400).json({
        success: false,
        message: 'A non-empty draft message for the selected channel is required before approval.',
      });
    }

    const beforeState = { decisionStatus: intervention.decisionStatus };
    intervention.decisionStatus = 'Approved';
    if (req.body.interventionType) {
      intervention.interventionType = req.body.interventionType;
    }
    intervention.channel = channel;
    intervention.outreachDraft = {
      ...(intervention.outreachDraft || {}),
      channel: channel.toLowerCase(),
      messages,
      preparedBy:
        intervention.outreachDraft?.preparedBy ||
        req.user?.email ||
        'authorized-reviewer',
      preparedAt: intervention.outreachDraft?.preparedAt || new Date(),
      approvedBy: req.user?.email || 'authorized-reviewer',
      approvedAt: new Date(),
    };
    await intervention.save();

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'INTERVENTION_APPROVED',
      entityType: 'Intervention',
      entityId: intervention.interventionId,
      beforeState,
      afterState: { decisionStatus: 'Approved', channel },
      reason: req.body.reason || 'Approved by authorized reviewer',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: 'Intervention approved.',
      data: intervention,
    });
  } catch (err) {
    return next(err);
  }
};

const saveDraft = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id, req.user);
    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Intervention not found.',
      });
    }

    if (!['Recommended', 'Pending Approval'].includes(intervention.decisionStatus)) {
      return res.status(409).json({
        success: false,
        message: `A draft cannot be submitted for an intervention with status "${intervention.decisionStatus}".`,
      });
    }

    const channel = normalizeChannel(req.body.channel);
    const messages = normalizeMessages(req.body.messages);
    if (!channel || !messages || !hasMessageForChannel(messages, channel)) {
      return res.status(400).json({
        success: false,
        message: 'Select a valid channel and provide a non-empty draft message.',
      });
    }

    const eligibility = await getOutreachEligibility(intervention);
    if (eligibility.error) {
      return res.status(eligibility.error.status).json({
        success: false,
        ...(eligibility.error.code ? { code: eligibility.error.code } : {}),
        message: eligibility.error.message,
      });
    }

    const beforeState = { decisionStatus: intervention.decisionStatus };
    const preparedAt = new Date();
    intervention.outreachDraft = {
      channel: channel.toLowerCase(),
      messages,
      preparedBy: req.user?.email || 'advisor',
      preparedAt,
    };
    intervention.channel = channel;
    intervention.decisionStatus = 'Pending Approval';
    await intervention.save();

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'advisor',
      action: 'INTERVENTION_DRAFT_SUBMITTED',
      entityType: 'Intervention',
      entityId: intervention.interventionId,
      beforeState,
      afterState: {
        decisionStatus: intervention.decisionStatus,
        channel,
        preparedBy: intervention.outreachDraft.preparedBy,
      },
      reason: req.body.reason || 'Outreach draft submitted for human review',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: 'Outreach draft saved for Service Manager or Admin review.',
      data: intervention,
    });
  } catch (err) {
    return next(err);
  }
};

const send = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id, req.user);
    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Intervention not found.',
      });
    }

    if (intervention.decisionStatus === 'Suppressed' || intervention.decisionStatus === 'Rejected') {
      return res.status(400).json({
        success: false,
        message: `Cannot send intervention with status "${intervention.decisionStatus}".`,
      });
    }
    if (intervention.decisionStatus !== 'Approved') {
      return res.status(409).json({
        success: false,
        code: 'APPROVAL_REQUIRED',
        message: 'A manager must approve this intervention before simulated outreach can run.',
      });
    }

    const eligibility = await getOutreachEligibility(intervention);
    if (eligibility.error) {
      return res.status(eligibility.error.status).json({
        success: false,
        ...(eligibility.error.code ? { code: eligibility.error.code } : {}),
        message: eligibility.error.message,
      });
    }
    const { customer, vehicle } = eligibility;

    const outcome = await recoverySimulator.simulateOutcome(
      customer,
      vehicle,
      intervention.toObject(),
      {
        persist: true,
        actorId: req.user ? String(req.user._id) : 'system',
        actorRole: req.user ? req.user.role : 'service_manager',
        ipAddress: req.ip || '',
        reason: req.body.reason || 'Simulated outreach outcome recorded by authorized reviewer',
      }
    );

    return res.status(200).json({
      success: true,
      message: `Simulated outreach outcome recorded (${outcome.outcomeStatus}).`,
      data: outcome,
    });
  } catch (err) {
    return next(err);
  }
};

const suppress = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id, req.user);
    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Intervention not found.',
      });
    }

    const beforeState = { decisionStatus: intervention.decisionStatus };
    const reason = req.body.reason || 'Suppressed by user';
    intervention.decisionStatus = 'Suppressed';
    intervention.recommendedReason = `Suppressed: ${reason}`;
    await intervention.save();

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'INTERVENTION_SUPPRESSED',
      entityType: 'Intervention',
      entityId: intervention.interventionId,
      beforeState,
      afterState: { decisionStatus: 'Suppressed' },
      reason,
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: 'Intervention suppressed.',
      data: intervention,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  generateRecommendations,
  getRecommendations,
  getRecommendation,
  approve,
  saveDraft,
  send,
  suppress,
};
