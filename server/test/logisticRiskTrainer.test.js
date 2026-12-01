const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSamples, splitSamples, train, MODEL_FEATURE_NAMES } = require('../services/logisticRiskTrainer');
const { assignRandomizedControlGroup } = require('../services/randomizedAssignment');

const createCustomer = (customerId) => ({
  customerId,
  acquisitionDate: new Date('2018-01-01T00:00:00.000Z'),
  lifetimeValue: 999999,
  customerStatus: 'Dormant',
});

const createOrder = (customerId, serviceDate, totalRevenue = 10000, customerSatisfactionScore = 4) => ({
  customerId,
  serviceDate: new Date(serviceDate),
  serviceStatus: 'Completed',
  mileageAtService: 30000,
  totalRevenue,
  customerSatisfactionScore,
});

const createDataset = () => ({
  customers: [
	createCustomer('missed-return'),
	createCustomer('returned'),
	createCustomer('immature'),
  ],
  vehicles: [],
  serviceOrders: [
	createOrder('missed-return', '2023-01-01T00:00:00.000Z'),
	createOrder('missed-return', '2023-11-01T00:00:00.000Z', 100000, 1),
	createOrder('returned', '2023-01-01T00:00:00.000Z'),
	createOrder('returned', '2023-08-01T00:00:00.000Z'),
	createOrder('immature', '2023-08-01T00:00:00.000Z'),
  ],
  appointments: [],
  campaignResponses: [],
  referenceDate: new Date('2023-10-01T00:00:00.000Z'),
});

test('labels only mature follow-up and excludes returns after the outcome window', () => {
  const samples = buildSamples(createDataset());
  const byCustomer = new Map(samples.map((sample) => [sample.customerId, sample]));

  assert.equal(byCustomer.get('missed-return').label, 1);
  assert.equal(byCustomer.get('returned').label, 0);
  assert.equal(byCustomer.has('immature'), false);
});

test('historical features do not use current customer value or future service details', () => {
  const samples = buildSamples(createDataset());
  const missedReturn = samples.find((sample) => sample.customerId === 'missed-return');
  const spendFeatureIndex = MODEL_FEATURE_NAMES.indexOf('lifetimeServiceSpendNorm');

  assert.ok(spendFeatureIndex >= 0);
  assert.ok(missedReturn.features[spendFeatureIndex] < 0.1);
  assert.equal(MODEL_FEATURE_NAMES.includes('campaignResponseRate'), false);
  assert.equal(MODEL_FEATURE_NAMES.includes('missedAppointments'), false);
});

test('chronological holdout contains only records at or after the cutoff', () => {
  const samples = Array.from({ length: 20 }, (_, index) => ({
	customerId: `customer-${index}`,
	label: index % 2,
	asOfDate: new Date(Date.UTC(2023, 0, index + 1)),
  }));
  const { train, test: holdout, cutoffDate } = splitSamples(samples);

  assert.equal(train.length, 16);
  assert.equal(holdout.length, 4);
  assert.ok(train.every((sample) => sample.asOfDate < cutoffDate));
  assert.ok(holdout.every((sample) => sample.asOfDate >= cutoffDate));
});

test('randomized control assignment matches the configured fixed-size allocation', () => {
  const controls = assignRandomizedControlGroup(101, 10);

  assert.equal(controls.size, 10);
  assert.ok([...controls].every((index) => index >= 0 && index < 101));
  assert.equal(assignRandomizedControlGroup(10, 0).size, 0);
  assert.equal(assignRandomizedControlGroup(10, 50).size, 5);
  assert.throws(() => assignRandomizedControlGroup(-1, 10), /recordCount/);
  assert.throws(() => assignRandomizedControlGroup(10, 51), /controlPercentage/);
});

test('trainer fits the missed-return target and records a chronological evaluation', () => {
  const customers = [];
  const serviceOrders = [];
  for (let index = 0; index < 70; index += 1) {
    const customerId = `training-${index}`;
    const monthOffset = Math.floor(index / 10);
    const serviceDate = new Date(Date.UTC(2024, 5 + monthOffset, (index % 10) + 1));
    customers.push(createCustomer(customerId));
    serviceOrders.push(createOrder(customerId, serviceDate));
    if (index % 10 >= 5) {
      serviceOrders.push(
        createOrder(
          customerId,
          new Date(serviceDate.getTime() + 250 * 24 * 60 * 60 * 1000)
        )
      );
    }
  }

  const run = train(
    { customers, serviceOrders, referenceDate: new Date('2025-11-01T00:00:00.000Z') },
    { dataSource: 'synthetic' }
  );

  assert.equal(run.modelVersion, 'sg-logreg-temporal-v2');
  assert.equal(run.trainingRecords + run.testRecords, 70);
  assert.match(run.labelDefinition, /90 days after the estimated due date/);
  assert.match(run.evaluationNotes, /Chronological holdout begins/);
  assert.deepEqual(Object.keys(run.modelArtifact.coefficients), MODEL_FEATURE_NAMES);
});
