const mongoose = require('mongoose');
const Dealership = require('../models/Dealership');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const Campaign = require('../models/Campaign');
const CampaignResponse = require('../models/CampaignResponse');
const Intervention = require('../models/Intervention');
const AuditLog = require('../models/AuditLog');
const ModelRun = require('../models/ModelRun');
const { seedDatabase } = require('../seed/index');
const constants = require('../config/constants');

let seedInProgress = false;

const seed = async (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      message: 'Sample data generation is disabled in production.',
    });
  }

  if (seedInProgress) {
    return res.status(409).json({
      success: false,
      message: 'A dataset generation is already running. Wait for it to finish, then refresh data status.',
    });
  }

  seedInProgress = true;
  try {
    const requestedSize = String(
      req.body?.size || req.query?.size || 'demo'
    ).toLowerCase();
    const size = constants.DATASET_SIZES[requestedSize] ? requestedSize : 'demo';

    const result = await seedDatabase({
      size,
      force: true,
      closeConnection: false,
    });

    return res.status(200).json({
      success: true,
      message: `Database seeded successfully with "${size}" dataset.`,
      data: result,
    });
  } catch (err) {
    return next(err);
  } finally {
    seedInProgress = false;
  }
};

const reset = async (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      message: 'Sample data reset is disabled in production.',
    });
  }

  try {
    await Promise.all([
      Customer.deleteMany({}),
      Vehicle.deleteMany({}),
      ServiceOrder.deleteMany({}),
      Appointment.deleteMany({}),
      Campaign.deleteMany({}),
      CampaignResponse.deleteMany({}),
      Intervention.deleteMany({}),
      AuditLog.deleteMany({}),
      ModelRun.deleteMany({}),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Synthetic operational data has been cleared. User accounts and dealerships were preserved.',
    });
  } catch (err) {
    return next(err);
  }
};

const getCompletenessMetric = async (name, Model, fields) => {
  const checks = fields.flatMap((field) => [
    { $ne: [`$${field}`, null] },
    { $ne: [`$${field}`, ''] },
  ]);
  const [summary] = await Model.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        complete: { $sum: { $cond: [{ $and: checks }, 1, 0] } },
      },
    },
  ]);
  const total = summary?.total || 0;
  const complete = summary?.complete || 0;
  return {
    name,
    total,
    complete,
    missing: total - complete,
    percentage: total > 0 ? Number(((complete / total) * 100).toFixed(1)) : null,
  };
};

const status = async (req, res, next) => {
  try {
    const [
      dealerships,
      users,
      customers,
      vehicles,
      serviceOrders,
      appointments,
      campaigns,
      campaignResponses,
      interventions,
      auditLogs,
      modelRuns,
      latestRun,
      sourceGroups,
      statusGroups,
      qualityMetrics,
      vehicleBrandDistribution,
    ] = await Promise.all([
      Dealership.countDocuments(),
      User.countDocuments(),
      Customer.countDocuments(),
      Vehicle.countDocuments(),
      ServiceOrder.countDocuments(),
      Appointment.countDocuments(),
      Campaign.countDocuments(),
      CampaignResponse.countDocuments(),
      Intervention.countDocuments(),
      AuditLog.countDocuments(),
      ModelRun.countDocuments(),
      ModelRun.findOne().sort({ runDate: -1 }).select('runId runDate modelVersion modelType dataSource trainingRecords testRecords rocAuc precision recall f1Score accuracy labelDefinition').lean(),
      Customer.aggregate([
        { $group: { _id: { $ifNull: ['$dataOrigin', 'unknown'] }, count: { $sum: 1 } } },
      ]),
      Customer.aggregate([
        { $group: { _id: { origin: { $ifNull: ['$dataOrigin', 'unknown'] }, status: '$customerStatus' }, count: { $sum: 1 } } },
      ]),
      Promise.all([
        getCompletenessMetric('Customer profile', Customer, ['customerId', 'acquisitionDate', 'dealershipId']),
        getCompletenessMetric('Contact information', Customer, ['phoneMasked', 'emailMasked']),
        getCompletenessMetric('Vehicle data', Vehicle, ['vehicleId', 'make', 'model', 'currentMileage']),
        getCompletenessMetric('Service history', ServiceOrder, ['serviceOrderId', 'serviceDate', 'customerId', 'mileageAtService']),
        getCompletenessMetric('Appointment data', Appointment, ['appointmentId', 'scheduledDate', 'appointmentStatus']),
      ]),
      Vehicle.aggregate([
        { $group: { _id: '$make', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const dataOriginCounts = { production: 0, synthetic: 0, unknown: 0 };
    sourceGroups.forEach(({ _id, count }) => {
      if (Object.prototype.hasOwnProperty.call(dataOriginCounts, _id)) dataOriginCounts[_id] = count;
      else dataOriginCounts.unknown += count;
    });
    const labeledStatuses = new Set(['Active', 'Recovered', 'Dormant', 'Churned']);
    const labeledCustomerCounts = { production: 0, synthetic: 0, unknown: 0 };
    statusGroups.forEach(({ _id, count }) => {
      if (labeledStatuses.has(_id.status) && Object.prototype.hasOwnProperty.call(labeledCustomerCounts, _id.origin)) {
        labeledCustomerCounts[_id.origin] += count;
      }
    });

    const readyStateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    return res.status(200).json({
      success: true,
      data: {
        sampleDataToolsEnabled: process.env.NODE_ENV !== 'production',
        databaseState: readyStateMap[mongoose.connection.readyState] || 'unknown',
        isSeeded: customers > 0 && dealerships > 0,
        collections: {
          dealerships,
          users,
          customers,
          vehicles,
          serviceOrders,
          appointments,
          campaigns,
          campaignResponses,
          interventions,
          auditLogs,
          modelRuns,
        },
        dataOriginCounts,
        labeledCustomerCounts,
        qualityMetrics,
        vehicleBrandDistribution: vehicleBrandDistribution.map((item) => ({
          brand: item._id || 'Unknown',
          count: item.count,
        })),
        latestModelRun: latestRun || null,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const dictionary = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      data: {
        currency: { code: 'INR', symbol: '₹' },
        riskBands: {
          Low: '0.00 - 0.39',
          Medium: '0.40 - 0.69',
          High: '0.70 - 1.00',
        },
        customerSegments: constants.CUSTOMER_SEGMENTS,
        vehicleSegments: constants.VEHICLE_SEGMENTS,
        vehicleSegmentAnnualRevenueINR: constants.VEHICLE_SEGMENT_REVENUE,
        vehicleMakes: constants.VEHICLE_MAKES,
        serviceTypes: constants.SERVICE_TYPES,
        interventionTypes: constants.INTERVENTION_TYPES,
        offerCostsINR: constants.OFFER_COSTS,
        channelTypes: constants.CHANNEL_TYPES,
        campaignTypes: constants.CAMPAIGN_TYPES,
        appointmentStatuses: constants.APPOINTMENT_STATUSES,
        interventionStatuses: constants.INTERVENTION_STATUSES,
        outcomeStatuses: constants.OUTCOME_STATUSES,
        upliftSegments: constants.UPLIFT_SEGMENTS,
        roles: constants.ROLES,
        riskFeatureWeights: constants.RISK_FEATURE_WEIGHTS,
        dealerships: constants.DEALERSHIPS_DATA,
        datasetSizes: constants.DATASET_SIZES,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  seed,
  reset,
  status,
  dictionary,
};
