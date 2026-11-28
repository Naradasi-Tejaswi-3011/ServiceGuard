const { v4: uuidv4 } = require('uuid');
const ModelRun = require('../models/ModelRun');
const riskEngine = require('./riskEngine');
const modelEvaluator = require('./modelEvaluator');

const MIN_CLASS_RECORDS = 10;
const TEST_FRACTION = 0.2;
const ITERATIONS = 1200;
const LEARNING_RATE = 0.15;
const L2_PENALTY = 0.02;
const LABELS = {
  positive: new Set(['Dormant', 'Churned']),
  negative: new Set(['Active', 'Recovered']),
};

const stableHash = (value) => {
  let hash = 2166136261;
  for (const char of String(value)) {
	hash ^= char.charCodeAt(0);
	hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const getLabel = (customer) => {
  if (LABELS.positive.has(customer.customerStatus)) return 1;
  if (LABELS.negative.has(customer.customerStatus)) return 0;
  return null;
};

const buildSamples = ({ customers, vehicles, serviceOrders, appointments, campaignResponses, referenceDate }) => {
  const vehicleByCustomer = new Map();
  vehicles.forEach((vehicle) => {
	if (!vehicleByCustomer.has(vehicle.customerId)) vehicleByCustomer.set(vehicle.customerId, vehicle);
  });

  const groupByCustomer = (records) => {
	const grouped = new Map();
	records.forEach((record) => {
	  if (!grouped.has(record.customerId)) grouped.set(record.customerId, []);
	  grouped.get(record.customerId).push(record);
	});
	return grouped;
  };

  const ordersByCustomer = groupByCustomer(serviceOrders);
  const appointmentsByCustomer = groupByCustomer(appointments);
  const responsesByCustomer = groupByCustomer(campaignResponses);
  const samples = [];

  customers.forEach((customer) => {
	const label = getLabel(customer);
	if (label === null) return;

	const raw = riskEngine.extractFeatures(
	  customer,
	  vehicleByCustomer.get(customer.customerId) || null,
	  ordersByCustomer.get(customer.customerId) || [],
	  appointmentsByCustomer.get(customer.customerId) || [],
	  responsesByCustomer.get(customer.customerId) || [],
	  referenceDate
	);
	const normalized = riskEngine.normalizeFeatures(raw);
	const features = Object.keys(riskEngine.FEATURE_WEIGHTS).map((name) => normalized[name]);
	if (features.some((value) => !Number.isFinite(value))) return;
	samples.push({ customerId: customer.customerId, label, features });
  });

  return samples;
};

const splitSamples = (samples) => {
  const train = [];
  const test = [];
  [0, 1].forEach((label) => {
	const classSamples = samples
	  .filter((sample) => sample.label === label)
	  .sort((a, b) => stableHash(a.customerId) - stableHash(b.customerId));
	const testCount = Math.max(2, Math.floor(classSamples.length * TEST_FRACTION));
	test.push(...classSamples.slice(0, testCount));
	train.push(...classSamples.slice(testCount));
  });
  return { train, test };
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
    trainingMethod: 'supervised_logistic_regression',
    modelArtifact: { $ne: null },
    ...(dataSource ? { dataSource } : {}),
  })
    .sort({ runDate: -1 })
    .select('modelArtifact')
    .lean();
  return latest?.modelArtifact || null;
};

const train = (dataset, { dataSource = 'unknown', createdBy = 'system' } = {}) => {
  const samples = buildSamples(dataset);
  const classes = {
	positive: samples.filter((sample) => sample.label === 1).length,
	negative: samples.filter((sample) => sample.label === 0).length,
  };
  if (classes.positive < MIN_CLASS_RECORDS || classes.negative < MIN_CLASS_RECORDS) {
	const minimum = MIN_CLASS_RECORDS;
	const err = new Error(
	  `Training requires at least ${minimum} labeled dormant/churned and ${minimum} active/recovered customers. Found ${classes.positive} positive and ${classes.negative} negative labels.`
	);
	err.statusCode = 422;
	throw err;
  }

  const { train: trainingSamples, test: testSamples } = splitSamples(samples);
  const featureNames = Object.keys(riskEngine.FEATURE_WEIGHTS);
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
  const totalCoefficientMagnitude = featureNames.reduce(
	(sum, name) => sum + Math.abs(fitted.coefficients[name]),
	0
  ) || 1;

  return {
	runId: `RUN-${uuidv4().slice(0, 8).toUpperCase()}`,
	runDate: new Date(),
	modelVersion: 'sg-logreg-trained-v1',
	modelType: 'Logistic regression (L2-regularized)',
	trainingMethod: 'supervised_logistic_regression',
	dataSource,
	labelDefinition: 'Dormant/Churned = positive; Active/Recovered = negative; At Risk excluded.',
	trainingRecords: trainingSamples.length,
	testRecords: testSamples.length,
	classCounts: classes,
	rocAuc,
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
	  modelVersion: 'sg-logreg-trained-v1',
	  dataSource,
	},
	createdBy,
  };
};

module.exports = {
  train,
  buildSamples,
  getLatestArtifact,
  sigmoid,
  getLabel,
  MIN_CLASS_RECORDS,
};
