const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const CampaignResponse = require('../models/CampaignResponse');
const Intervention = require('../models/Intervention');
const Dealership = require('../models/Dealership');
const AuditLog = require('../models/AuditLog');
const riskEngine = require('../services/riskEngine');
const revenueEngine = require('../services/revenueEngine');
const recommendationEngine = require('../services/recommendationEngine');
const outreachEngine = require('../services/outreachEngine');

const findCustomerByIdentifier = async (identifier) => {
  let customer = await Customer.findOne({ customerId: identifier });
  if (!customer && mongoose.Types.ObjectId.isValid(identifier)) {
    customer = await Customer.findById(identifier);
  }
  return customer;
};

const buildCustomerFilter = (query) => {
  const filter = {};
  if (query.dealershipId && query.dealershipId !== 'ALL') {
    filter.dealershipId = query.dealershipId;
  }
  if (query.riskBand && query.riskBand !== 'ALL') {
    filter.riskBand = query.riskBand;
  }
  const segment = query.segment || query.customerSegment;
  if (segment && segment !== 'ALL') {
    filter.customerSegment = segment;
  }
  const status = query.status || query.customerStatus;
  if (status && status !== 'ALL') {
    filter.customerStatus = status;
  }
  if (query.preferredChannel && query.preferredChannel !== 'ALL') {
    filter.preferredChannel = query.preferredChannel;
  }
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { customerId: regex },
      { firstName: regex },
      { lastName: regex },
      { city: regex },
      { phoneMasked: regex },
      { emailMasked: regex },
    ];
  }
  return filter;
};

const toCsvString = (rows, columns) => {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCell(row[c.key])).join(',')
  );
  return [header, ...lines].join('\r\n');
};

const loadCustomerContext = async (customerId) => {
  const [vehicles, serviceOrders, appointments, campaignResponses, interventions] =
    await Promise.all([
      Vehicle.find({ customerId }).lean(),
      ServiceOrder.find({ customerId }).sort({ serviceDate: -1 }).lean(),
      Appointment.find({ customerId }).sort({ scheduledDate: -1 }).lean(),
      CampaignResponse.find({ customerId }).sort({ sentDate: -1 }).lean(),
      Intervention.find({ customerId }).sort({ createdAt: -1 }).lean(),
    ]);

  return {
    vehicles,
    primaryVehicle: vehicles[0] || null,
    serviceOrders,
    appointments,
    campaignResponses,
    interventions,
  };
};

const getCustomers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = buildCustomerFilter(req.query);
    const sortField = req.query.sortBy || 'riskScore';
    const sortDir = req.query.sortOrder === 'asc' ? 1 : -1;
    const allowedSorts = [
      'riskScore',
      'revenueAtRisk',
      'lifetimeValue',
      'firstName',
      'acquisitionDate',
      'createdAt',
    ];
    const sortObj = {
      [allowedSorts.includes(sortField) ? sortField : 'riskScore']: sortDir,
      customerId: 1,
    };

    const [customers, total] = await Promise.all([
      Customer.find(filter).sort(sortObj).skip(skip).limit(limit).lean(),
      Customer.countDocuments(filter),
    ]);

    const customerIds = customers.map((c) => c.customerId);
    const vehicles = await Vehicle.find({ customerId: { $in: customerIds } }).lean();
    const vehicleByCustomer = new Map();
    vehicles.forEach((v) => {
      if (!vehicleByCustomer.has(v.customerId)) {
        vehicleByCustomer.set(v.customerId, v);
      }
    });

    const enriched = customers.map((c) => ({
      ...c,
      vehicle: vehicleByCustomer.get(c.customerId) || null,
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

const getCustomer = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const vehicles = await Vehicle.find({ customerId: customer.customerId }).lean();
    return res.status(200).json({
      success: true,
      data: {
        ...customer.toObject(),
        vehicles,
        primaryVehicle: vehicles[0] || null,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getCustomer360 = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const customerObj = customer.toObject();
    const [context, dealership] = await Promise.all([
      loadCustomerContext(customerObj.customerId),
      Dealership.findOne({ dealershipId: customerObj.dealershipId }).lean(),
    ]);

    const riskAnalysis = riskEngine.scoreCustomer(
      customerObj,
      context.primaryVehicle,
      context.serviceOrders,
      context.appointments,
      context.campaignResponses
    );

    const customerForRev = { ...customerObj, riskScore: riskAnalysis.score };
    const revenueAnalysis = revenueEngine.calculateRevenueAtRisk(
      customerForRev,
      context.primaryVehicle,
      context.serviceOrders
    );

    const recommendationAnalysis = recommendationEngine.evaluateCustomer(
      { ...customerForRev, riskBand: riskAnalysis.band },
      context.primaryVehicle,
      context.serviceOrders,
      context.appointments,
      context.campaignResponses,
      revenueAnalysis
    );

    const outreachPreview = outreachEngine.generateMessage(
      { ...customerForRev, riskBand: riskAnalysis.band, revenueAtRisk: revenueAnalysis.revenueAtRisk },
      context.primaryVehicle,
      recommendationAnalysis.topRecommendation,
      dealership
    );

    return res.status(200).json({
      success: true,
      data: {
        customer: customerObj,
        dealership,
        vehicles: context.vehicles,
        primaryVehicle: context.primaryVehicle,
        serviceOrders: context.serviceOrders,
        appointments: context.appointments,
        campaignResponses: context.campaignResponses,
        interventions: context.interventions,
        riskAnalysis,
        revenueAnalysis,
        recommendationAnalysis,
        outreachPreview,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getRisk = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const context = await loadCustomerContext(customer.customerId);
    const riskAnalysis = riskEngine.scoreCustomer(
      customer.toObject(),
      context.primaryVehicle,
      context.serviceOrders,
      context.appointments,
      context.campaignResponses
    );

    return res.status(200).json({
      success: true,
      customerId: customer.customerId,
      data: riskAnalysis,
    });
  } catch (err) {
    return next(err);
  }
};

const getRevenueAtRisk = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const context = await loadCustomerContext(customer.customerId);
    const revenueAnalysis = revenueEngine.calculateRevenueAtRisk(
      customer.toObject(),
      context.primaryVehicle,
      context.serviceOrders
    );

    return res.status(200).json({
      success: true,
      customerId: customer.customerId,
      data: revenueAnalysis,
    });
  } catch (err) {
    return next(err);
  }
};

const getRecommendations = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const context = await loadCustomerContext(customer.customerId);
    const evaluation = recommendationEngine.evaluateCustomer(
      customer.toObject(),
      context.primaryVehicle,
      context.serviceOrders,
      context.appointments,
      context.campaignResponses
    );

    return res.status(200).json({
      success: true,
      customerId: customer.customerId,
      data: {
        ...evaluation,
        savedInterventions: context.interventions,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getOutreachPreview = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const [context, dealership] = await Promise.all([
      loadCustomerContext(customer.customerId),
      Dealership.findOne({ dealershipId: customer.dealershipId }).lean(),
    ]);

    const evaluation = recommendationEngine.evaluateCustomer(
      customer.toObject(),
      context.primaryVehicle,
      context.serviceOrders,
      context.appointments,
      context.campaignResponses
    );

    const requestedType = req.query.interventionType;
    const chosenIntervention =
      (requestedType &&
        evaluation.rankedInterventions.find((i) => i.interventionType === requestedType)) ||
      evaluation.topRecommendation;

    const preview = outreachEngine.generateMessage(
      customer.toObject(),
      context.primaryVehicle,
      chosenIntervention,
      dealership
    );

    if (!preview) {
      return res.status(200).json({
        success: true,
        suppressed: true,
        message: 'Customer has opted out or lacks marketing consent. Outreach draft suppressed.',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      suppressed: false,
      data: preview,
    });
  } catch (err) {
    return next(err);
  }
};

const suppress = async (req, res, next) => {
  try {
    const customer = await findCustomerByIdentifier(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    const reason = req.body.reason || 'Suppressed by service management';
    const beforeState = {
      optOut: customer.optOut,
      marketingConsent: customer.marketingConsent,
    };

    customer.optOut = true;
    customer.marketingConsent = false;
    await customer.save();

    await Intervention.updateMany(
      {
        customerId: customer.customerId,
        decisionStatus: { $in: ['Recommended', 'Pending Approval', 'Approved'] },
      },
      {
        $set: {
          decisionStatus: 'Suppressed',
          recommendedReason: `Suppressed: ${reason}`,
        },
      }
    );

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'service_manager',
      action: 'CUSTOMER_OUTREACH_SUPPRESSED',
      entityType: 'Customer',
      entityId: customer.customerId,
      beforeState,
      afterState: { optOut: true, marketingConsent: false },
      reason,
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: 'Customer outreach suppressed and open interventions updated.',
      data: customer,
    });
  } catch (err) {
    return next(err);
  }
};

const exportCSV = async (req, res, next) => {
  try {
    const filter = buildCustomerFilter(req.query);
    const customers = await Customer.find(filter)
      .sort({ riskScore: -1, customerId: 1 })
      .limit(5000)
      .lean();

    const csv = toCsvString(customers, [
      { key: 'customerId', label: 'Customer ID' },
      { key: 'firstName', label: 'First Name' },
      { key: 'lastName', label: 'Last Name' },
      { key: 'city', label: 'City' },
      { key: 'dealershipId', label: 'Dealership ID' },
      { key: 'customerSegment', label: 'Segment' },
      { key: 'preferredChannel', label: 'Preferred Channel' },
      { key: 'customerStatus', label: 'Status' },
      { key: 'riskScore', label: 'Risk Score' },
      { key: 'riskBand', label: 'Risk Band' },
      { key: 'revenueAtRisk', label: 'Revenue At Risk (INR)' },
      { key: 'forecastAnnualRevenue', label: 'Forecast Annual Revenue (INR)' },
      { key: 'lifetimeValue', label: 'Lifetime Value (INR)' },
      { key: 'recommendedAction', label: 'Recommended Action' },
      { key: 'marketingConsent', label: 'Marketing Consent' },
      { key: 'optOut', label: 'Opt Out' },
    ]);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="serviceguard-customers.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCustomers,
  getCustomer,
  getCustomer360,
  getRisk,
  getRevenueAtRisk,
  getRecommendations,
  getOutreachPreview,
  suppress,
  exportCSV,
};
