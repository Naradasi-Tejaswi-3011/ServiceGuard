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
const recommendationEngine = require('../services/recommendationEngine');
const outreachEngine = require('../services/outreachEngine');
const recoverySimulator = require('../services/recoverySimulator');

const findInterventionByIdentifier = async (identifier) => {
  let intervention = await Intervention.findOne({ interventionId: identifier });
  if (!intervention && mongoose.Types.ObjectId.isValid(identifier)) {
    intervention = await Intervention.findById(identifier);
  }
  return intervention;
};

const generateRecommendations = async (req, res, next) => {
  try {
    const {
      customerId,
      dealershipId,
      riskBand,
      limit = 50,
    } = req.body || {};

    const query = {};
    if (customerId) {
      query.customerId = customerId;
    } else {
      if (dealershipId && dealershipId !== 'ALL') query.dealershipId = dealershipId;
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
    const [vehicles, orders, appointments, responses, existingOpen] = await Promise.all([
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
        respMap.get(customer.customerId) || []
      );

      const top = evalResult.topRecommendation;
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
        controlAssignment: idx % 10 === 0 ? 'Holdout Control' : 'Treatment',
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

    const filter = {};
    if (req.query.dealershipId && req.query.dealershipId !== 'ALL') {
      filter.dealershipId = req.query.dealershipId;
    }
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
    const intervention = await findInterventionByIdentifier(req.params.id);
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
    const intervention = await findInterventionByIdentifier(req.params.id);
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

    const beforeState = { decisionStatus: intervention.decisionStatus };
    intervention.decisionStatus = 'Approved';
    if (req.body.interventionType) {
      intervention.interventionType = req.body.interventionType;
    }
    if (req.body.channel) {
      intervention.channel = req.body.channel;
    }
    await intervention.save();

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'INTERVENTION_APPROVED',
      entityType: 'Intervention',
      entityId: intervention.interventionId,
      beforeState,
      afterState: { decisionStatus: 'Approved' },
      reason: req.body.reason || 'Approved by service manager',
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

const send = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id);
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

    const [customer, vehicle] = await Promise.all([
      Customer.findOne({ customerId: intervention.customerId }).lean(),
      Vehicle.findOne({ vehicleId: intervention.vehicleId }).lean(),
    ]);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Associated customer not found.',
      });
    }

    if (customer.optOut || customer.marketingConsent === false) {
      return res.status(400).json({
        success: false,
        message: 'Customer has opted out or lacks marketing consent.',
      });
    }

    const outcome = await recoverySimulator.simulateOutcome(
      customer,
      vehicle,
      intervention.toObject(),
      {
        persist: true,
        actorId: req.user ? String(req.user._id) : 'system',
        actorRole: req.user ? req.user.role : 'service_manager',
        ipAddress: req.ip || '',
        reason: req.body.reason || 'Manual intervention outreach triggered',
      }
    );

    return res.status(200).json({
      success: true,
      message: `Intervention sent (${outcome.outcomeStatus}).`,
      data: outcome,
    });
  } catch (err) {
    return next(err);
  }
};

const suppress = async (req, res, next) => {
  try {
    const intervention = await findInterventionByIdentifier(req.params.id);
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
  send,
  suppress,
};
