const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Campaign = require('../models/Campaign');
const CampaignResponse = require('../models/CampaignResponse');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const Appointment = require('../models/Appointment');
const Intervention = require('../models/Intervention');
const AuditLog = require('../models/AuditLog');
const recoverySimulator = require('../services/recoverySimulator');
const { assignRandomizedControlGroup } = require('../services/randomizedAssignment');
const { getSettingsConfig } = require('../services/settingsConfig');
const {
  getAssignedDealershipId,
  getDealershipScopeFilter,
  isDealershipScopedRole,
} = require('../utils/dealershipScope');
const {
  CAMPAIGN_TYPES,
  CHANNEL_TYPES,
  RISK_BAND_VALUES,
  CUSTOMER_SEGMENTS,
} = require('../config/constants');

const normalizeAll = (value) => {
  if (value === undefined || value === null || value === '' || String(value).toLowerCase() === 'all') {
    return 'ALL';
  }
  return String(value).trim();
};

const normalizeChannel = (value) => {
  const normalized = String(value || '').trim();
  const aliases = {
    whatsapp: 'WhatsApp',
    sms: 'SMS',
    email: 'Email',
    call: 'Phone Call',
    'advisor call': 'Phone Call',
  };
  return aliases[normalized.toLowerCase()] || normalized;
};

const getTargetLimit = (value) =>
  Math.min(500, Math.max(10, parseInt(value, 10) || 150));

const getEligibleAudience = async (targetQuery, targetLimit) => {
  const customers = await Customer.find(targetQuery)
    .sort({ riskScore: -1, customerId: 1 })
    .lean();
  const customerIds = customers.map((customer) => customer.customerId);
  const now = new Date();
  const bookedCustomers = customerIds.length
    ? await Appointment.distinct('customerId', {
        customerId: { $in: customerIds },
        appointmentStatus: 'Booked',
        scheduledDate: { $gte: now },
      })
    : [];
  const bookedSet = new Set(bookedCustomers);
  const contactable = customers.filter(
    (customer) => customer.marketingConsent === true && customer.optOut === false
  );
  const negativeResponseRisk = contactable.filter(
    (customer) => customer.upliftSegment === 'Negative-response risk'
  );
  const negativeSet = new Set(negativeResponseRisk.map((customer) => customer.customerId));
  const eligible = contactable.filter(
    (customer) => !bookedSet.has(customer.customerId) && !negativeSet.has(customer.customerId)
  );
  const consentExcluded = customers.filter(
    (customer) => customer.marketingConsent !== true
  ).length;
  const optOutExcluded = customers.filter(
    (customer) => customer.marketingConsent === true && customer.optOut !== false
  ).length;
  const alreadyBookedExcluded = contactable.filter((customer) =>
    bookedSet.has(customer.customerId)
  ).length;

  return {
    customers,
    eligible,
    selected: eligible.slice(0, targetLimit),
    consentExcluded,
    optOutExcluded,
    alreadyBookedExcluded,
    negativeResponseExcluded: negativeResponseRisk.filter(
      (customer) => !bookedSet.has(customer.customerId)
    ).length,
  };
};

const findCampaignByIdentifier = async (identifier, user) => {
  const scopeFilter = getDealershipScopeFilter(user);
  let campaign = await Campaign.findOne({ ...scopeFilter, campaignId: identifier });
  if (!campaign && mongoose.Types.ObjectId.isValid(identifier)) {
    campaign = await Campaign.findOne({ ...scopeFilter, _id: identifier });
  }
  return campaign;
};

const mapOfferToInterventionType = (offerType = '', channel = 'WhatsApp') => {
  const lower = offerType.toLowerCase();
  if (lower.includes('discount')) return 'Service Discount';
  if (lower.includes('pickup')) return 'Pickup & Delivery';
  if (lower.includes('express')) return 'Express Service Slot';
  if (lower.includes('courtesy') || lower.includes('loaner')) return 'Courtesy Vehicle';
  if (lower.includes('loyalty') || lower.includes('points')) return 'Loyalty Bonus Points';
  if (channel === 'Phone Call') return 'Advisor Personal Call';
  if (channel === 'WhatsApp') return 'WhatsApp Reminder';
  return 'Standard Reminder';
};

const getCampaigns = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const dealershipFilter = getDealershipScopeFilter(
      req.user,
      req.query.dealershipId
    );
    const filter = { ...dealershipFilter };
    if (filter.dealershipId && !isDealershipScopedRole(req.user)) {
      filter.dealershipId = { $in: [filter.dealershipId, 'ALL'] };
    }
    if (req.query.status && req.query.status !== 'ALL') {
      filter.status = req.query.status;
    }
    if (req.query.campaignType && req.query.campaignType !== 'ALL') {
      filter.campaignType = req.query.campaignType;
    }
    if (req.query.channel && req.query.channel !== 'ALL') {
      filter.channel = req.query.channel;
    }
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).trim(), 'i');
      filter.$or = [{ campaignId: regex }, { name: regex }];
    }

    const [campaigns, total] = await Promise.all([
      Campaign.find(filter).sort({ sendDate: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      Campaign.countDocuments(filter),
    ]);
    const responseCounts = campaigns.length
      ? await CampaignResponse.aggregate([
          { $match: { campaignId: { $in: campaigns.map((campaign) => campaign.campaignId) }, replied: true } },
          { $group: { _id: '$campaignId', count: { $sum: 1 } } },
        ])
      : [];
    const responseCountByCampaign = new Map(
      responseCounts.map(({ _id, count }) => [_id, count])
    );

    return res.status(200).json({
      success: true,
      data: campaigns.map((campaign) => ({
        ...campaign,
        responseCount: responseCountByCampaign.get(campaign.campaignId) || 0,
      })),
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

const previewCampaignAudience = async (req, res, next) => {
  try {
    const dealershipId = normalizeAll(req.query.dealershipId);
    const targetRiskBand = normalizeAll(req.query.targetRiskBand || req.query.riskBand);
    const targetSegment = normalizeAll(req.query.targetSegment || req.query.segment);
    const targetLimit = getTargetLimit(req.query.limit);

    const targetQuery = getDealershipScopeFilter(req.user, dealershipId);
    if (targetRiskBand !== 'ALL') targetQuery.riskBand = targetRiskBand;
    if (targetSegment !== 'ALL') targetQuery.customerSegment = targetSegment;

    const audience = await getEligibleAudience(targetQuery, targetLimit);
    const selected = audience.selected;

    return res.status(200).json({
      success: true,
      data: {
        totalInScope: audience.customers.length,
        eligible: audience.eligible.length,
        selectedForSimulation: selected.length,
        targetLimit,
        consentExcluded: audience.consentExcluded,
        optOutExcluded: audience.optOutExcluded,
        alreadyBookedExcluded: audience.alreadyBookedExcluded,
        negativeResponseExcluded: audience.negativeResponseExcluded,
        revenueAtRiskInAudience: Math.round(
          selected.reduce((sum, customer) => sum + Number(customer.revenueAtRisk || 0), 0)
        ),
        averageRevenueAtRisk:
          selected.length > 0
            ? Math.round(
                selected.reduce(
                  (sum, customer) => sum + Number(customer.revenueAtRisk || 0),
                  0
                ) / selected.length
              )
            : 0,
        highRiskCount: selected.filter((customer) => customer.riskBand === 'High').length,
        highRiskShare:
          selected.length > 0
            ? Number(
                (
                  (selected.filter((customer) => customer.riskBand === 'High').length /
                    selected.length) *
                  100
                ).toFixed(1)
              )
            : 0,
        consentCoverage:
          audience.customers.length > 0
            ? Number(
                (
                  (audience.customers.filter(
                    (customer) => customer.marketingConsent === true
                  ).length /
                    audience.customers.length) *
                  100
                ).toFixed(1)
              )
            : null,
        excludedCount: audience.customers.length - audience.eligible.length,
        filters: {
          dealershipId,
          targetRiskBand,
          targetSegment,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

const createCampaign = async (req, res, next) => {
  try {
    const {
      name,
      offerType,
      sendDate,
      costPerContact,
      controlPercentage,
      bookingAttributionDays,
      serviceAttributionDays,
      status,
    } = req.body;
    const campaignType = req.body.campaignType || req.body.type;
    const channel = normalizeChannel(req.body.channel);
    const targetCriteria = req.body.targetCriteria || {};
    let dealershipId = normalizeAll(
      req.body.dealershipId || req.body.dealership || targetCriteria.dealership
    );
    const targetSegment = normalizeAll(
      req.body.targetSegment || req.body.segment || targetCriteria.segment
    );
    const targetRiskBand = normalizeAll(
      req.body.targetRiskBand || req.body.riskBand || targetCriteria.riskBand
    );

    if (!name || !campaignType || !channel || !offerType) {
      return res.status(400).json({
        success: false,
        message: 'name, campaignType, channel, and offerType are required.',
      });
    }
    if (isDealershipScopedRole(req.user)) {
      const assignedDealershipId = getAssignedDealershipId(req.user);
      if (!assignedDealershipId) {
        return res.status(403).json({
          success: false,
          message: 'A dealership must be assigned before creating campaigns.',
        });
      }
      dealershipId = assignedDealershipId;
    }
    if (!CAMPAIGN_TYPES.includes(campaignType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid campaignType. Choose one of: ${CAMPAIGN_TYPES.join(', ')}.`,
      });
    }
    if (!CHANNEL_TYPES.includes(channel)) {
      return res.status(400).json({
        success: false,
        message: `Invalid channel. Choose one of: ${CHANNEL_TYPES.join(', ')}.`,
      });
    }
    if (targetRiskBand !== 'ALL' && !RISK_BAND_VALUES.includes(targetRiskBand)) {
      return res.status(400).json({
        success: false,
        message: `Invalid targetRiskBand. Choose ALL or one of: ${RISK_BAND_VALUES.join(', ')}.`,
      });
    }
    if (targetSegment !== 'ALL' && !CUSTOMER_SEGMENTS.includes(targetSegment)) {
      return res.status(400).json({
        success: false,
        message: `Invalid targetSegment. Choose ALL or one of: ${CUSTOMER_SEGMENTS.join(', ')}.`,
      });
    }
    const normalizedControlPercentage = Number(controlPercentage ?? 10);
    const normalizedCostPerContact = Number(costPerContact ?? 120);
    const normalizedBookingAttributionDays = Number(bookingAttributionDays ?? 14);
    const normalizedServiceAttributionDays = Number(serviceAttributionDays ?? 30);
    if (!Number.isFinite(normalizedCostPerContact) || normalizedCostPerContact < 0) {
      return res.status(400).json({
        success: false,
        message: 'costPerContact must be a non-negative number.',
      });
    }
    if (
      !Number.isFinite(normalizedControlPercentage) ||
      normalizedControlPercentage < 0 ||
      normalizedControlPercentage > 50
    ) {
      return res.status(400).json({
        success: false,
        message: 'controlPercentage must be between 0 and 50.',
      });
    }
    if (
      !Number.isInteger(normalizedBookingAttributionDays) ||
      normalizedBookingAttributionDays < 1 ||
      normalizedBookingAttributionDays > 90 ||
      !Number.isInteger(normalizedServiceAttributionDays) ||
      normalizedServiceAttributionDays < 1 ||
      normalizedServiceAttributionDays > 90
    ) {
      return res.status(400).json({
        success: false,
        message: 'Attribution windows must be whole numbers between 1 and 90 days.',
      });
    }

    const campaign = await Campaign.create({
      campaignId: `CMP-${uuidv4().slice(0, 6).toUpperCase()}`,
      name: String(name).trim(),
      campaignType,
      channel,
      offerType,
      sendDate: sendDate ? new Date(sendDate) : new Date(),
      costPerContact: normalizedCostPerContact,
      controlPercentage: normalizedControlPercentage,
      bookingAttributionDays: normalizedBookingAttributionDays,
      serviceAttributionDays: normalizedServiceAttributionDays,
      dealershipId,
      targetSegment,
      targetRiskBand,
      status: status || 'Draft',
      createdBy: req.user?.email || 'system',
    });

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'CAMPAIGN_CREATED',
      entityType: 'Campaign',
      entityId: campaign.campaignId,
      afterState: campaign.toObject(),
      reason: 'New retention campaign created',
      ipAddress: req.ip || '',
    });

    return res.status(201).json({
      success: true,
      data: campaign,
    });
  } catch (err) {
    return next(err);
  }
};

const getCampaign = async (req, res, next) => {
  try {
    const campaign = await findCampaignByIdentifier(req.params.id, req.user);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found.',
      });
    }
    return res.status(200).json({
      success: true,
      data: campaign,
    });
  } catch (err) {
    return next(err);
  }
};

const launchCampaign = async (req, res, next) => {
  try {
    const campaign = await findCampaignByIdentifier(req.params.id, req.user);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found.',
      });
    }

    const maxTargets = getTargetLimit(req.body.limit);

    const targetQuery = {
      marketingConsent: true,
      optOut: false,
    };
    if (campaign.dealershipId && campaign.dealershipId !== 'ALL') {
      targetQuery.dealershipId = campaign.dealershipId;
    }
    if (campaign.targetSegment && campaign.targetSegment !== 'ALL') {
      targetQuery.customerSegment = campaign.targetSegment;
    }
    if (campaign.targetRiskBand && campaign.targetRiskBand !== 'ALL') {
      targetQuery.riskBand = campaign.targetRiskBand;
    }

    const audience = await getEligibleAudience(targetQuery, maxTargets);
    const previouslyAssignedCustomers = new Set(
      await CampaignResponse.distinct('customerId', { campaignId: campaign.campaignId })
    );
    const targets = audience.eligible
      .filter((customer) => !previouslyAssignedCustomers.has(customer.customerId))
      .slice(0, maxTargets);

    if (targets.length === 0) {
      return res.status(409).json({
        success: false,
        code: 'NO_ELIGIBLE_CUSTOMERS',
        message:
          'No new eligible consented customers match the selected dealership, risk band, and segment; all matching customers may already be assigned to this campaign. Adjust the filters or audience; no additional campaign simulation was run.',
        data: {
          filters: {
            dealershipId: campaign.dealershipId,
            targetSegment: campaign.targetSegment,
            targetRiskBand: campaign.targetRiskBand,
          },
        },
      });
    }

    const customerIds = targets.map((t) => t.customerId);
    const [vehicles, settings] = await Promise.all([
      Vehicle.find({ customerId: { $in: customerIds } }).lean(),
      getSettingsConfig(),
    ]);
    const vehicleByCustomer = new Map();
    vehicles.forEach((v) => {
      if (!vehicleByCustomer.has(v.customerId)) vehicleByCustomer.set(v.customerId, v);
    });

    const interventionType = mapOfferToInterventionType(
      campaign.offerType,
      campaign.channel
    );
    const offerCost =
      settings.offerCosts[interventionType] ?? campaign.costPerContact ?? 100;
    const now = new Date();

    const responseDocs = [];
    const interventionDocs = [];
    const customerUpdates = [];
    const controlIndexes = assignRandomizedControlGroup(
      targets.length,
      Number(campaign.controlPercentage ?? 10)
    );

    let delivered = 0;
    let opened = 0;
    let clicked = 0;
    let booked = 0;
    let completed = 0;
    let revenueRecovered = 0;
    let treatmentCount = 0;
    let controlCount = 0;

    targets.forEach((customer, idx) => {
      const vehicle = vehicleByCustomer.get(customer.customerId) || null;
      const isControl = controlIndexes.has(idx);
      if (isControl) controlCount += 1;
      else treatmentCount += 1;
      const baselineProb = Math.max(0.06, Math.min(0.42, (1 - (customer.riskScore || 0.5)) * 0.45));
      const incrementalProb = 0.22;

      const simIntervention = {
        interventionId: `INT-${uuidv4().slice(0, 8).toUpperCase()}`,
        customerId: customer.customerId,
        vehicleId: vehicle?.vehicleId || 'VEH-UNKNOWN',
        dealershipId: customer.dealershipId,
        campaignId: campaign.campaignId,
        interventionType,
        channel: campaign.channel,
        offerCost,
        baselineRecoveryProbability: Number(baselineProb.toFixed(4)),
        incrementalRecoveryProbability: incrementalProb,
        expectedRecoverableRevenue: Math.max(customer.revenueAtRisk || 14000, 9000),
        expectedValueAfterCost: Math.round(
          incrementalProb * Math.max(customer.revenueAtRisk || 14000, 9000) - offerCost
        ),
        recommendedRank: 1,
        decisionStatus: 'Sent',
        recommendedReason: `Launched via campaign ${campaign.name}`,
        sentDate: now,
        controlAssignment: isControl ? 'Holdout Control' : 'Treatment',
        createdBy: req.user?.email || 'campaign-launcher',
      };

      const sim = recoverySimulator.computeSimulatedOutcome(
        customer,
        vehicle,
        simIntervention,
        { variationSeed: campaign.campaignId }
      );

      simIntervention.outcomeStatus = sim.outcomeStatus;
      simIntervention.appointmentBooked = sim.booked;
      simIntervention.serviceCompleted = sim.completed;
      simIntervention.revenueRecovered = sim.revenueRecovered;
      interventionDocs.push(simIntervention);

      const wasOpened = sim.delivered && (sim.responded || idx % 3 !== 0);
      const wasClicked = sim.booked || (wasOpened && idx % 2 === 0);

      if (sim.delivered) delivered += 1;
      if (wasOpened) opened += 1;
      if (wasClicked) clicked += 1;
      if (sim.booked && !isControl) booked += 1;
      if (sim.completed && !isControl) completed += 1;
      if (!isControl) revenueRecovered += sim.revenueRecovered;

      responseDocs.push({
        responseId: `RSP-${uuidv4().slice(0, 8).toUpperCase()}`,
        campaignId: campaign.campaignId,
        customerId: customer.customerId,
        sentDate: now,
        delivered: sim.delivered,
        opened: wasOpened,
        clicked: wasClicked,
        replied: sim.responded,
        appointmentBooked: sim.booked,
        serviceCompleted: sim.completed,
        revenueAttributed: sim.revenueRecovered,
        controlAssignment: isControl ? 'Holdout Control' : 'Treatment',
        bookingAttributionDays: campaign.bookingAttributionDays || 14,
        serviceAttributionDays: campaign.serviceAttributionDays || 30,
        responseWindowDays: sim.booked
          ? (idx % Math.min(7, campaign.bookingAttributionDays || 14)) + 1
          : 0,
      });

      if (sim.completed) {
        customerUpdates.push({
          updateOne: {
            filter: { customerId: customer.customerId },
            update: {
              $set: { customerStatus: 'Recovered' },
              $inc: { lifetimeValue: sim.revenueRecovered },
            },
          },
        });
      }
    });

    if (responseDocs.length > 0) {
      await CampaignResponse.insertMany(responseDocs, { ordered: false });
    }
    if (interventionDocs.length > 0) {
      await Intervention.insertMany(interventionDocs, { ordered: false });
    }
    if (customerUpdates.length > 0) {
      await Customer.bulkWrite(customerUpdates);
    }

    const totalTargeted = targets.length;
    const totalCost =
      treatmentCount * ((campaign.costPerContact ?? 100) + offerCost);

    const beforeState = {
      status: campaign.status,
      totalSent: campaign.totalSent,
      revenueRecovered: campaign.revenueRecovered,
    };

    campaign.status = 'Active';
    campaign.sendDate = now;
    campaign.totalTargeted += totalTargeted;
    campaign.totalSent += treatmentCount;
    campaign.treatmentCount += treatmentCount;
    campaign.controlCount += controlCount;
    campaign.delivered += delivered;
    campaign.opened += opened;
    campaign.clicked += clicked;
    campaign.booked += booked;
    campaign.completed += completed;
    campaign.revenueRecovered += revenueRecovered;
    campaign.totalCost += totalCost;
    await campaign.save();

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'CAMPAIGN_LAUNCHED',
      entityType: 'Campaign',
      entityId: campaign.campaignId,
      beforeState,
      afterState: {
        status: campaign.status,
        targetedThisRun: totalTargeted,
        controlAssignmentMethod: 'Cryptographic randomization with fixed-size control allocation',
        outcomesSimulated: true,
        bookedThisRun: booked,
        completedThisRun: completed,
        revenueRecoveredThisRun: revenueRecovered,
      },
      reason: 'Campaign cohort randomly assigned to treatment and holdout; outcomes simulated',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: `Campaign launched to ${totalTargeted} targeted customers.`,
      data: {
        campaign,
        runSummary: {
          targeted: totalTargeted,
          treatment: treatmentCount,
          control: controlCount,
          delivered,
          opened,
          clicked,
          booked,
          completed,
          revenueRecovered,
          totalCost,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getCampaignPerformance = async (req, res, next) => {
  try {
    const campaign = await findCampaignByIdentifier(req.params.id, req.user);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found.',
      });
    }

    const responses = await CampaignResponse.find({
      campaignId: campaign.campaignId,
    }).lean();

    const customerIds = responses.map((r) => r.customerId);
    const customers = await Customer.find({
      customerId: { $in: customerIds },
    })
      .select('customerId customerSegment riskBand')
      .lean();
    const custMap = new Map(customers.map((c) => [c.customerId, c]));

    const segmentPerf = {};
    responses.forEach((r) => {
      const seg = custMap.get(r.customerId)?.customerSegment || 'Unknown';
      if (!segmentPerf[seg]) {
        segmentPerf[seg] = { segment: seg, sent: 0, booked: 0, completed: 0, revenue: 0 };
      }
      segmentPerf[seg].sent += 1;
      if (r.appointmentBooked) segmentPerf[seg].booked += 1;
      if (r.serviceCompleted) segmentPerf[seg].completed += 1;
      segmentPerf[seg].revenue += r.revenueAttributed || 0;
    });

    const sent = campaign.totalSent || responses.length || 1;
    const roi =
      campaign.totalCost > 0
        ? Number(
            (((campaign.revenueRecovered - campaign.totalCost) / campaign.totalCost) * 100).toFixed(
              1
            )
          )
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        campaign,
        rates: {
          deliveryRate: Number(((campaign.delivered / sent) * 100).toFixed(1)),
          openRate: Number(
            ((campaign.opened / Math.max(1, campaign.delivered)) * 100).toFixed(1)
          ),
          clickRate: Number(
            ((campaign.clicked / Math.max(1, campaign.opened)) * 100).toFixed(1)
          ),
          bookingRate: Number(((campaign.booked / sent) * 100).toFixed(1)),
          completionRate: Number(((campaign.completed / sent) * 100).toFixed(1)),
          roiPercentage: roi,
          costPerCompletedService:
            campaign.completed > 0
              ? Math.round(campaign.totalCost / campaign.completed)
              : 0,
        },
        segmentBreakdown: Object.values(segmentPerf),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getCampaignResponses = async (req, res, next) => {
  try {
    const campaign = await findCampaignByIdentifier(req.params.id, req.user);
    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found.',
      });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const filter = { campaignId: campaign.campaignId };
    if (req.query.bookedOnly === 'true') {
      filter.appointmentBooked = true;
    }

    const [responses, total] = await Promise.all([
      CampaignResponse.find(filter)
        .sort({ revenueAttributed: -1, sentDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      CampaignResponse.countDocuments(filter),
    ]);

    const customerIds = responses.map((r) => r.customerId);
    const customers = await Customer.find({ customerId: { $in: customerIds } })
      .select('customerId firstName lastName customerSegment riskBand preferredChannel')
      .lean();
    const custMap = new Map(customers.map((c) => [c.customerId, c]));

    const data = responses.map((r) => ({
      ...r,
      customer: custMap.get(r.customerId) || null,
    }));

    return res.status(200).json({
      success: true,
      data,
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

module.exports = {
  getCampaigns,
  previewCampaignAudience,
  createCampaign,
  getCampaign,
  launchCampaign,
  getCampaignPerformance,
  getCampaignResponses,
};
