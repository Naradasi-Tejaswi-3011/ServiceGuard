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
const logisticRiskTrainer = require('../services/logisticRiskTrainer');
const { getSettingsConfig } = require('../services/settingsConfig');
const { ROLES } = require('../config/constants');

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
    const hasThresholdOverride = Object.prototype.hasOwnProperty.call(
      req.body || {},
      'riskThreshold'
    );
    if (hasThresholdOverride && req.user?.role !== ROLES.ADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Only an administrator can change the model evaluation threshold.',
      });
    }

    const startTime = Date.now();
    const [customers, vehicles, serviceOrders, appointments, campaignResponses, settings] =
      await Promise.all([
        Customer.find().lean(),
        Vehicle.find().lean(),
        ServiceOrder.find().lean(),
        Appointment.find().lean(),
        CampaignResponse.find().lean(),
        getSettingsConfig(),
      ]);

    if (customers.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No customers found in database. Import or seed customer records first.',
      });
    }

    const productionCustomers = customers.filter((customer) => customer.dataOrigin === 'production');
    const syntheticCustomers = customers.filter((customer) => customer.dataOrigin === 'synthetic');
    const unknownCustomers = customers.length - productionCustomers.length - syntheticCustomers.length;
    const dataSource = productionCustomers.length > 0 ? 'production' : 'synthetic';
    const trainingCustomers = dataSource === 'production' ? productionCustomers : syntheticCustomers;
    if (trainingCustomers.length === 0) {
      const message = syntheticCustomers.length === 0 && productionCustomers.length === 0
        ? `Found ${unknownCustomers} customer record(s), but their source is unknown. Regenerate the synthetic demo dataset in Settings, or import records with verified production provenance; unknown records are deliberately not labeled as real.`
        : 'No eligible customer records found. Regenerate demo data or import labeled dealership records.';
      return res.status(422).json({ success: false, message });
    }

    const previousRun = hasThresholdOverride
      ? null
      : await ModelRun.findOne().sort({ createdAt: -1 }).select('evaluationThreshold').lean();
    const requestedThreshold = Number(
      hasThresholdOverride
        ? req.body.riskThreshold
        : previousRun?.evaluationThreshold ?? 0.7
    );
    if (!Number.isFinite(requestedThreshold) || requestedThreshold < 0.5 || requestedThreshold > 0.95) {
      return res.status(400).json({
        success: false,
        message: 'riskThreshold must be between 0.50 and 0.95.',
      });
    }

    const now = new Date();
    const trainedRun = logisticRiskTrainer.train(
      { customers: trainingCustomers, vehicles, serviceOrders, appointments, campaignResponses, referenceDate: now },
      {
        dataSource,
        createdBy: req.user?.email || 'manual-trigger',
        riskThreshold: requestedThreshold,
      }
    );
    const modelArtifact = trainedRun.modelArtifact;
    const vehicleMap = new Map();
    vehicles.forEach((vehicle) => {
      if (!vehicleMap.has(vehicle.customerId)) vehicleMap.set(vehicle.customerId, vehicle);
    });
    const ordersMap = groupByCustomerId(serviceOrders);
    const aptsMap = groupByCustomerId(appointments);
    const respMap = groupByCustomerId(campaignResponses);
    const bulkOps = [];
    const riskDistribution = { low: 0, medium: 0, high: 0 };

    trainingCustomers.forEach((customer) => {
      const cid = customer.customerId;
      const vehicle = vehicleMap.get(cid) || null;
      const custOrders = ordersMap.get(cid) || [];
      const custApts = aptsMap.get(cid) || [];
      const custResps = respMap.get(cid) || [];
      const risk = riskEngine.scoreCustomer(
        customer, vehicle, custOrders, custApts, custResps, now, modelArtifact
      );
      const updatedCustomer = { ...customer, riskScore: risk.score, riskBand: risk.band };
      const revenue = revenueEngine.calculateRevenueAtRisk(updatedCustomer, vehicle, custOrders);
      const recommendation = recommendationEngine.evaluateCustomer(
        updatedCustomer, vehicle, custOrders, custApts, custResps, revenue, settings
      );

      if (risk.band === 'Low') riskDistribution.low += 1;
      else if (risk.band === 'Medium') riskDistribution.medium += 1;
      else riskDistribution.high += 1;

      bulkOps.push({
        updateOne: {
          filter: { customerId: cid },
          update: {
            $set: {
              riskScore: risk.score,
              riskBand: risk.band,
              topRiskDrivers: risk.topDrivers,
              revenueAtRisk: revenue.revenueAtRisk,
              forecastAnnualRevenue: revenue.forecastAnnual,
              recommendedAction: recommendation.topRecommendation?.interventionType || customer.recommendedAction,
              upliftSegment: recommendation.upliftSegment,
              lastModelRunAt: now,
            },
          },
        },
      });
    });

    await Customer.bulkWrite(bulkOps);
    const trainingCustomerIds = new Set(trainingCustomers.map((customer) => customer.customerId));
    const modelRun = await ModelRun.create({
      ...trainedRun,
      riskDistribution,
      dataQualityIssues: modelEvaluator.detectDataQualityIssues(
        trainingCustomers,
        vehicles.filter((vehicle) => trainingCustomerIds.has(vehicle.customerId)),
        serviceOrders.filter((order) => trainingCustomerIds.has(order.customerId)),
        appointments.filter((appointment) => trainingCustomerIds.has(appointment.customerId))
      ),
    });

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'analyst',
      action: 'MODEL_PIPELINE_EXECUTED',
      entityType: 'ModelRun',
      entityId: modelRun.runId,
      afterState: {
        dataSource,
        customersScored: bulkOps.length,
        rocAuc: modelRun.rocAuc,
        f1Score: modelRun.f1Score,
        riskDistribution: modelRun.riskDistribution,
      },
      reason: `Trained and evaluated supervised logistic regression using ${dataSource} customer records`,
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: `Trained on ${modelRun.trainingRecords} records, evaluated on ${modelRun.testRecords} held-out records, and scored ${bulkOps.length} ${dataSource} customers in ${Date.now() - startTime}ms.`,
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
      return res.status(200).json({
        success: true,
        data: null,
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
      return res.status(200).json({
        success: true,
        data: null,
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
