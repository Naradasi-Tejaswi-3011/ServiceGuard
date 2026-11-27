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

const seed = async (req, res, next) => {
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
  }
};

const reset = async (req, res, next) => {
  try {
    await Promise.all([
      Dealership.deleteMany({}),
      User.deleteMany({}),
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
      message: 'All ServiceGuard collections have been cleared.',
    });
  } catch (err) {
    return next(err);
  }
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
      ModelRun.findOne().sort({ runDate: -1 }).select('runId runDate modelVersion rocAuc').lean(),
    ]);

    const readyStateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    return res.status(200).json({
      success: true,
      data: {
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
