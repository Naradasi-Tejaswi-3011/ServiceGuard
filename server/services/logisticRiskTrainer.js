const { v4: uuidv4 } = require('uuid');
const ModelRun = require('../models/ModelRun');
const riskEngine = require('./riskEngine');
const modelEvaluator = require('./modelEvaluator');

const MIN_CLASS_RECORDS = 10;
const MIN_HOLDOUT_CLASS_RECORDS = 2;
const TEST_FRACTION = 0.2;
const ITERATIONS = 1200;
const LEARNING_RATE = 0.15;
const L2_PENALTY = 0.02;
const RETURN_GRACE_DAYS = 90;
const DEFAULT_SERVICE_INTERVAL_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
const TRAINING_METHOD = 'supervised_logistic_regression_temporal_return';
const LABEL_DEFINITION = 'From each anchor service to 90 days after the estimated due date: positive = no subsequent completed service by the end of the window; negative = a completed service in the window. Samples without full follow-up are excluded.';
const UNAVAILABLE_HISTORICAL_FEATURES = new Set([
  'kmSinceLastService',
  'overdueMileage',
  'missedAppointments',
  'noShowCount',
  'ignoredReminders',
  'campaignResponseRate',
  'hasBookedAppointment',
  'rescheduleCount',
  'cancelledAppointments',
  'optOutFlag',
]);
const MODEL_FEATURE_NAMES = Object.keys(riskEngine.FEATURE_WEIGHTS).filter(
  (name) => !UNAVAILABLE_HISTORICAL_FEATURES.has(name)
);

const groupByCustomer = (records = []) => {
  const grouped = new Map();
  records.forEach((record) => {
	if (!grouped.has(record.customerId)) grouped.set(record.customerId, []);
	grouped.get(record.customerId).push(record);
  });
  return grouped;
};

const median = (values) => {
  if (!values.length) return DEFAULT_SERVICE_INTERVAL_DAYS;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2
	? sorted[middle]
	: (sorted[middle - 1] + sorted[middle]) / 2;
  return Math.max(30, Math.min(540, value));
};

const buildSamples = ({
  customers = [],
  vehicles = [],
  serviceOrders = [],
  appointments = [],
  campaignResponses = [],
  referenceDate = new Date(),
}) => {
  const vehicleByCustomer = groupByCustomer(vehicles);
  const ordersByCustomer = groupByCustomer(serviceOrders);
  const cutoffDate = new Date(referenceDate);
  const samples = [];

  customers.forEach((customer) => {
	const completedOrders = (ordersByCustomer.get(customer.customerId) || [])
	  .filter((order) =>
		(!order.serviceStatus || order.serviceStatus === 'Completed') &&
		Number.isFinite(new Date(order.serviceDate).getTime())
	  )
	  .sort((a, b) => new Date(a.serviceDate) - new Date(b.serviceDate));
	if (!completedOrders.length) return;

	const customerVehicles = vehicleByCustomer.get(customer.customerId) || [];
	const vehicle = customerVehicles[0] || null;

	for (let index = 0; index < completedOrders.length; index += 1) {
	  const anchorOrder = completedOrders[index];
	  const anchorDate = new Date(anchorOrder.serviceDate);
	  const priorGaps = completedOrders
		.slice(1, index + 1)
		.map((order, gapIndex) =>
		  (new Date(order.serviceDate) - new Date(completedOrders[gapIndex].serviceDate)) / DAY_MS
		)
		.filter((gap) => gap > 0);
	  const intervalDays = median(priorGaps.slice(-3));
	  const dueDate = new Date(anchorDate.getTime() + intervalDays * DAY_MS);
	  const outcomeEnd = new Date(dueDate.getTime() + RETURN_GRACE_DAYS * DAY_MS);
	  if (outcomeEnd > cutoffDate) continue;

	  const nextService = completedOrders
		.slice(index + 1)
		.find((order) => new Date(order.serviceDate) <= outcomeEnd);
	  const label = nextService ? 0 : 1;
	  const knownOrders = completedOrders.slice(0, index + 1);
	  const knownLifetimeRevenue = knownOrders.reduce(
		(sum, order) => sum + Number(order.totalRevenue || 0),
		0
	  );
	  const customerAtDueDate = {
		...customer,
		lifetimeValue: knownLifetimeRevenue,
		optOut: false,
		marketingConsent: true,
	  };
	  const vehicleAtDueDate = vehicle
		? { ...vehicle, currentMileage: Number(anchorOrder.mileageAtService || 0) }
		: null;
	  const raw = riskEngine.extractFeatures(
		customerAtDueDate,
		vehicleAtDueDate,
		knownOrders,
		[],
		[],
		dueDate
	  );
	  const normalized = riskEngine.normalizeFeatures(raw);
	  const features = MODEL_FEATURE_NAMES.map((name) => normalized[name]);
	  if (features.some((value) => !Number.isFinite(value))) continue;

	  samples.push({
		customerId: customer.customerId,
		label,
		features,
		asOfDate: dueDate,
		outcomeEnd,
		intervalDays,
		revenueAtRisk: 0,
	  });
	}
  });

  const latestSampleByCustomer = new Map();
  samples.forEach((sample) => {
	const previous = latestSampleByCustomer.get(sample.customerId);
	if (!previous || sample.asOfDate > previous.asOfDate) {
	  latestSampleByCustomer.set(sample.customerId, sample);
	}
  });
  return [...latestSampleByCustomer.values()];
};

const splitSamples = (samples) => {
  const chronological = [...samples].sort((a, b) => a.asOfDate - b.asOfDate);
  const splitIndex = Math.floor(chronological.length * (1 - TEST_FRACTION));
  if (splitIndex <= 0 || splitIndex >= chronological.length) {
	return { train: [], test: [], cutoffDate: null };
  }

  const cutoffDate = chronological[splitIndex].asOfDate;
  return {
	train: chronological.filter((sample) => sample.asOfDate < cutoffDate),
	test: chronological.filter((sample) => sample.asOfDate >= cutoffDate),
	cutoffDate,
  };
};

const sigmoid = (value) => {
  if (value >= 0) {
	const exp = Math.exp(-value);
	return 1 / (1 + exp);
  }
  const exp = Math.exp(value);
  return exp / (1 + exp);
};

const fitLogisticRegression = (samples, featureNames) => {
  const coefficients = Object.fromEntries(featureNames.map((name) => [name, 0]));
  let intercept = 0;
  const positives = samples.filter((sample) => sample.label === 1).length;
  const negatives = samples.length - positives;
  const positiveScale = samples.length / (2 * positives);
  const negativeScale = samples.length / (2 * negatives);

  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
	let interceptGradient = 0;
	const gradients = featureNames.map(() => 0);

	samples.forEach((sample) => {
	  const logit = intercept + sample.features.reduce(
		(sum, value, index) => sum + value * coefficients[featureNames[index]],
		0
	  );
	  const classScale = sample.label === 1 ? positiveScale : negativeScale;
	  const error = (sigmoid(logit) - sample.label) * classScale;
	  interceptGradient += error;
	  sample.features.forEach((value, index) => {
		gradients[index] += error * value;
	  });
	});

	const inverseCount = 1 / samples.length;
	intercept -= LEARNING_RATE * interceptGradient * inverseCount;
	featureNames.forEach((name, index) => {
	  const gradient = gradients[index] * inverseCount + L2_PENALTY * coefficients[name];
	  coefficients[name] -= LEARNING_RATE * gradient;
	});
  }

  return { intercept: Number(intercept.toFixed(6)), coefficients };
};

const getLatestArtifact = async (dataSource) => {
  const latest = await ModelRun.findOne({
    trainingMethod: TRAINING_METHOD,
    modelArtifact: { $ne: null },
    ...(dataSource ? { dataSource } : {}),
  })
    .sort({ runDate: -1 })
    .select('modelArtifact')
    .lean();
  return latest?.modelArtifact || null;
};

const train = (
  dataset,
  { dataSource = 'unknown', createdBy = 'system', riskThreshold = 0.7 } = {}
) => {
  const samples = buildSamples(dataset);
  const classes = {
	positive: samples.filter((sample) => sample.label === 1).length,
	negative: samples.filter((sample) => sample.label === 0).length,
  };
  if (classes.positive < MIN_CLASS_RECORDS || classes.negative < MIN_CLASS_RECORDS) {
	const minimum = MIN_CLASS_RECORDS;
	const err = new Error(
	  `Training requires at least ${minimum} mature positive and ${minimum} mature negative service-return examples. Found ${classes.positive} positive and ${classes.negative} negative examples.`
	);
	err.statusCode = 422;
	throw err;
  }

  const { train: trainingSamples, test: testSamples, cutoffDate } = splitSamples(samples);
  const trainingClasses = [0, 1].map(
	(label) => trainingSamples.filter((sample) => sample.label === label).length
  );
  const testClasses = [0, 1].map(
	(label) => testSamples.filter((sample) => sample.label === label).length
  );
  if (
	trainingClasses.some((count) => count < MIN_CLASS_RECORDS) ||
	testClasses.some((count) => count < MIN_HOLDOUT_CLASS_RECORDS)
  ) {
	const err = new Error(
	  'Training requires at least 10 examples of each outcome in the earlier training period and at least 2 of each outcome in the later chronological holdout. Add more mature service history.'
	);
	err.statusCode = 422;
	throw err;
  }

  const featureNames = MODEL_FEATURE_NAMES;
  const fitted = fitLogisticRegression(trainingSamples, featureNames);
  const scores = testSamples.map((sample) => sigmoid(
	fitted.intercept + sample.features.reduce(
	  (sum, value, index) => sum + value * fitted.coefficients[featureNames[index]],
	  0
	)
  ));
  const actuals = testSamples.map((sample) => sample.label);
  const rocAuc = modelEvaluator.calculateROCAUC(scores, actuals);
  const { precision, recall, f1Score, accuracy, confusionMatrix } =
	modelEvaluator.calculatePrecisionRecallF1(scores, actuals, 0.5);
  const evaluationThreshold = Math.max(0.5, Math.min(0.95, Number(riskThreshold) || 0.7));
  const thresholdResult = modelEvaluator.calculatePrecisionRecallF1(
    scores,
    actuals,
    evaluationThreshold
  );
  const totalPositiveExposure = testSamples.reduce(
    (sum, sample) => sum + (sample.label === 1 ? sample.revenueAtRisk : 0),
    0
  );
  const capturedPositiveExposure = testSamples.reduce(
    (sum, sample, index) =>
      sum +
      (sample.label === 1 && scores[index] >= evaluationThreshold
        ? sample.revenueAtRisk
        : 0),
    0
  );
  const thresholdMetrics = Array.from({ length: 46 }, (_, index) => {
    const threshold = Number((0.5 + index / 100).toFixed(2));
    const result = modelEvaluator.calculatePrecisionRecallF1(scores, actuals, threshold);
    const matrix = result.confusionMatrix;
    const negativeCount = matrix.trueNegative + matrix.falsePositive;
    const capturedRevenueAtRisk = testSamples.reduce(
      (sum, sample, sampleIndex) =>
        sum +
        (sample.label === 1 && scores[sampleIndex] >= threshold
          ? sample.revenueAtRisk
          : 0),
      0
    );
    return {
      threshold,
      flaggedCount: matrix.truePositive + matrix.falsePositive,
      precision: result.precision,
      recall: result.recall,
      falsePositiveRate:
        negativeCount > 0
          ? Number((matrix.falsePositive / negativeCount).toFixed(4))
          : 0,
      confusionMatrix: matrix,
      capturedRevenueAtRiskAmount:
        totalPositiveExposure > 0 ? Math.round(capturedRevenueAtRisk) : null,
      capturedRevenueAtRisk:
        totalPositiveExposure > 0
          ? Number((capturedRevenueAtRisk / totalPositiveExposure).toFixed(4))
          : null,
      totalPositiveRevenueAtRisk:
        totalPositiveExposure > 0 ? Math.round(totalPositiveExposure) : null,
    };
  });
  const thresholdConfusion = thresholdResult.confusionMatrix;
  const negativeCount = thresholdConfusion.trueNegative + thresholdConfusion.falsePositive;
  const businessMetrics = {
    threshold: evaluationThreshold,
    precision: thresholdResult.precision,
    recall: thresholdResult.recall,
    f1Score: thresholdResult.f1Score,
    highRiskCaptureRate: thresholdResult.recall,
    highRiskFalsePositiveRate:
      negativeCount > 0
        ? Number((thresholdConfusion.falsePositive / negativeCount).toFixed(4))
        : 0,
    confusionMatrix: thresholdConfusion,
    revenueAtRiskCoverage:
      totalPositiveExposure > 0
        ? Number((capturedPositiveExposure / totalPositiveExposure).toFixed(4))
        : null,
    revenueAtRiskCoverageNote:
      totalPositiveExposure > 0
        ? 'Share of stored revenue-at-risk exposure among positive-label holdout customers captured above the selected threshold.'
        : 'Not measured for the historical holdout; customer lifetime value is not a validated recoverable-revenue outcome.',
  };
  const calibrationMetrics = modelEvaluator.calculateCalibrationMetrics(scores, actuals);
  const totalCoefficientMagnitude = featureNames.reduce(
	(sum, name) => sum + Math.abs(fitted.coefficients[name]),
	0
  ) || 1;

  return {
	runId: `RUN-${uuidv4().slice(0, 8).toUpperCase()}`,
	runDate: new Date(),
	modelVersion: 'sg-logreg-temporal-v2',
	modelType: 'Logistic regression (L2-regularized; 90-day service-return outcome)',
	trainingMethod: TRAINING_METHOD,
	dataSource,
	labelDefinition: LABEL_DEFINITION,
	evaluationNotes: `One latest mature snapshot per customer; features are restricted to service history known by the estimated due date. Chronological holdout begins ${cutoffDate.toISOString().slice(0, 10)}. The due interval uses the median of up to three prior observed service gaps, or a 180-day fallback when there is no prior gap.`,
	evaluationThreshold,
	businessMetrics,
	thresholdMetrics,
	calibrationMetrics,
	trainingRecords: trainingSamples.length,
	testRecords: testSamples.length,
	classCounts: classes,
	rocAuc,
	prAuc: modelEvaluator.calculatePRAUC(scores, actuals),
	precision,
	recall,
	f1Score,
	accuracy,
	confusionMatrix,
	featureImportance: featureNames.map((feature) => ({
	  feature,
	  weight: fitted.coefficients[feature],
	  importance: Number((Math.abs(fitted.coefficients[feature]) / totalCoefficientMagnitude).toFixed(4)),
	})).sort((a, b) => b.importance - a.importance),
	modelArtifact: {
	  intercept: fitted.intercept,
	  coefficients: fitted.coefficients,
	  threshold: 0.5,
	  modelVersion: 'sg-logreg-temporal-v2',
	  dataSource,
	},
	createdBy,
  };
};

module.exports = {
  train,
  buildSamples,
  splitSamples,
  getLatestArtifact,
  sigmoid,
  MODEL_FEATURE_NAMES,
  MIN_CLASS_RECORDS,
};
