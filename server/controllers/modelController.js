const { v4: uuidv4 } = require('uuid');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const CampaignResponse = require('../models/CampaignResponse');
const ModelRun = require('../models/ModelRun');
const AuditLog = require('../models/AuditLog');
const riskEngine = require('../services/riskEngine');
const revenueEngine = require('../services/revenueEngine');
const recommendationEngine = require('../services/recommendationEngine');
const modelEvaluator = require('../services/modelEvaluator');

const groupByCustomerId = (docs) => {
  const map = new Map();
  docs.forEach((doc) => {
    if (!map.has(doc.customerId)) map.set(doc.customerId, []);
    map.get(doc.customerId).push(doc);
  });
  return map;
};

const runModel = async (req, res, next) => {
  try {
    const startTime = Date.now();
    const [customers, vehicles, serviceOrders, appointments, campaignResponses] =
      await Promise.all([
        Customer.find().lean(),
        Vehicle.find().lean(),
        ServiceOrder.find().lean(),
        Appointment.find().lean(),
        CampaignResponse.find().lean(),
      ]);

    if (customers.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No customers found in database. Seed data before running the model.',
      });
    }

    const vehicleMap = new Map();
    vehicles.forEach((v) => {
      if (!vehicleMap.has(v.customerId)) vehicleMap.set(v.customerId, v);
    });
    const ordersMap = groupByCustomerId(serviceOrders);
    const aptsMap = groupByCustomerId(appointments);
    const respMap = groupByCustomerId(campaignResponses);

    const now = new Date();
    const bulkOps = [];

    customers.forEach((customer) => {
      const cid = customer.customerId;
      const vehicle = vehicleMap.get(cid) || null;
      const custOrders = ordersMap.get(cid) || [];
      const custApts = aptsMap.get(cid) || [];
      const custResps = respMap.get(cid) || [];

      const risk = riskEngine.scoreCustomer(
        customer,
        vehicle,
        custOrders,
        custApts,
        custResps,
        now
      );

      const updatedCustomer = {
        ...customer,
        riskScore: risk.score,
        riskBand: risk.band,
      };
      const rev = revenueEngine.calculateRevenueAtRisk(
        updatedCustomer,
        vehicle,
        custOrders
      );
      const rec = recommendationEngine.evaluateCustomer(
        updatedCustomer,
        vehicle,
        custOrders,
        custApts,
        custResps,
        rev
      );

      bulkOps.push({
        updateOne: {
          filter: { customerId: cid },
          update: {
            $set: {
              riskScore: risk.score,
              riskBand: risk.band,
              topRiskDrivers: risk.topDrivers,
              revenueAtRisk: rev.revenueAtRisk,
              forecastAnnualRevenue: rev.forecastAnnual,
              recommendedAction:
                rec.topRecommendation?.interventionType || customer.recommendedAction,
              upliftSegment: rec.upliftSegment,
              lastModelRunAt: now,
            },
          },
        },
      });
    });

    if (bulkOps.length > 0) {
      await Customer.bulkWrite(bulkOps);
    }

    const refreshedCustomers = await Customer.find().lean();
    const modelRun = await modelEvaluator.run(
      refreshedCustomers,
      vehicles,
      serviceOrders,
      appointments,
      {
        createdBy: req.user?.email || 'manual-trigger',
      }
    );

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'analyst',
      action: 'MODEL_PIPELINE_EXECUTED',
      entityType: 'ModelRun',
      entityId: modelRun.runId,
      afterState: {
        customersScored: bulkOps.length,
        rocAuc: modelRun.rocAuc,
        f1Score: modelRun.f1Score,
        riskDistribution: modelRun.riskDistribution,
      },
      reason: 'Full customer risk, revenue-at-risk, and model evaluation re-run',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: `Scored ${bulkOps.length} customers in ${Date.now() - startTime}ms.`,
      data: modelRun,
    });
  } catch (err) {
    return next(err);
  }
};

const getLatest = async (req, res, next) => {
  try {
    const latest = await ModelRun.findOne().sort({ runDate: -1 }).lean();
    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No model runs recorded yet.',
      });
    }
    return res.status(200).json({
      success: true,
      data: latest,
    });
  } catch (err) {
    return next(err);
  }
};

const getHistory = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const history = await ModelRun.find().sort({ runDate: -1 }).limit(limit).lean();
    return res.status(200).json({
      success: true,
      data: history,
    });
  } catch (err) {
    return next(err);
  }
};

const getFeatureImportance = async (req, res, next) => {
  try {
    const latest = await ModelRun.findOne().sort({ runDate: -1 }).lean();
    const weights = latest?.featureImportance?.length
      ? latest.featureImportance
      : modelEvaluator.calculateFeatureImportance(riskEngine.FEATURE_WEIGHTS);

    const enriched = weights.map((item) => ({
      ...item,
      label: riskEngine.FEATURE_LABELS[item.feature] || item.feature,
      direction: item.weight >= 0 ? 'Risk Increasing' : 'Protective / Retention',
    }));

    return res.status(200).json({
      success: true,
      modelVersion: latest?.modelVersion || riskEngine.MODEL_VERSION,
      data: enriched,
    });
  } catch (err) {
    return next(err);
  }
};

const getPerformance = async (req, res, next) => {
  try {
    const latest = await ModelRun.findOne().sort({ runDate: -1 }).lean();
    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No model performance records available.',
      });
    }

    // Build smooth calibration / score decile bins from live customer scores
    const customers = await Customer.find().select('riskScore riskBand customerStatus').lean();
    const bins = Array.from({ length: 10 }, (_, idx) => ({
      bin: `${idx * 10}-${(idx + 1) * 10}%`,
      count: 0,
      avgScore: 0,
      atRiskCount: 0,
    }));

    customers.forEach((c) => {
      const score = Math.min(0.999, Math.max(0, Number(c.riskScore || 0)));
      const idx = Math.min(9, Math.floor(score * 10));
      bins[idx].count += 1;
      bins[idx].avgScore += score;
      if (c.riskBand === 'High' || c.customerStatus === 'Dormant') {
        bins[idx].atRiskCount += 1;
      }
    });

    const scoreDistribution = bins.map((b) => ({
      bin: b.bin,
      count: b.count,
      avgPredictedRisk: b.count > 0 ? Number((b.avgScore / b.count).toFixed(4)) : 0,
      actualAtRiskRate: b.count > 0 ? Number((b.atRiskCount / b.count).toFixed(4)) : 0,
    }));

    return res.status(200).json({
      success: true,
      data: {
        ...latest,
        scoreDistribution,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  runModel,
  getLatest,
  getHistory,
  getFeatureImportance,
  getPerformance,
};
