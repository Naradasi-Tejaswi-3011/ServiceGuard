const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TRIGGER_WINDOWS,
  classifyTriggerWindow,
  evaluateCustomerMoment,
  simulateLiveEvent,
} = require('../services/momentEngine');

test('classifyTriggerWindow maps daysUntilDue into the expected 5 windows', () => {
  assert.equal(classifyTriggerWindow(30), TRIGGER_WINDOWS.EARLY_WATCH);
  assert.equal(classifyTriggerWindow(14), TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT);
  assert.equal(classifyTriggerWindow(0), TRIGGER_WINDOWS.PRE_DUE_SWEET_SPOT);
  assert.equal(classifyTriggerWindow(-1), TRIGGER_WINDOWS.DUE_NOW);
  assert.equal(classifyTriggerWindow(-14), TRIGGER_WINDOWS.DUE_NOW);
  assert.equal(classifyTriggerWindow(-15), TRIGGER_WINDOWS.WIN_BACK_WINDOW);
  assert.equal(classifyTriggerWindow(-45), TRIGGER_WINDOWS.WIN_BACK_WINDOW);
  assert.equal(classifyTriggerWindow(-46), TRIGGER_WINDOWS.CRITICAL_LAPSE);
});

test('evaluateCustomerMoment detects no-show, reminder fatigue escalation, and optimal send window', () => {
  const refDate = new Date('2026-12-03T10:00:00Z');
  const lastServiceDate = new Date('2026-06-01T10:00:00Z'); // ~185 days ago -> Due Now
  const customer = {
    customerId: 'CUST-TEST-1',
    firstName: 'Priya',
    lastName: 'Sharma',
    city: 'Hyderabad',
    dealershipId: 'DLR-HYD-01',
    customerSegment: 'Convenience Seeker',
    preferredChannel: 'WhatsApp',
    marketingConsent: true,
    optOut: false,
    manualSuppression: false,
    riskScore: 0.78,
    riskBand: 'High',
    forecastAnnualRevenue: 18400,
    revenueAtRisk: 14352,
  };
  const vehicle = {
    vehicleId: 'VEH-TEST-1',
    make: 'Maruti Suzuki',
    model: 'Swift',
    modelYear: 2023,
    segment: 'Economy',
    currentMileage: 24500,
  };
  const serviceOrders = [
    {
      serviceDate: lastServiceDate,
      mileageAtService: 14800,
      serviceStatus: 'Completed',
      totalAmount: 9200,
    },
  ];
  const appointments = [
    {
      appointmentStatus: 'No-show',
      noShowFlag: true,
      scheduledDate: new Date('2026-11-28T10:00:00Z'),
    },
  ];
  const campaignResponses = [
    { delivered: true, sentDate: new Date('2026-12-01T10:00:00Z'), opened: false, clicked: false, replied: false, appointmentBooked: false },
    { delivered: true, sentDate: new Date('2026-12-02T10:00:00Z'), opened: false, clicked: false, replied: false, appointmentBooked: false },
  ];

  const moment = evaluateCustomerMoment({
    customer,
    vehicle,
    serviceOrders,
    appointments,
    campaignResponses,
    referenceDate: refDate,
  });

  assert.equal(moment.triggerWindow, TRIGGER_WINDOWS.DUE_NOW);
  assert.ok(moment.urgencyScore >= 70, `Expected high urgencyScore, got ${moment.urgencyScore}`);
  assert.ok(
    moment.activeTriggers.some((t) => t.code === 'NO_SHOW_RECOVERY'),
    'Should detect NO_SHOW_RECOVERY trigger'
  );
  assert.ok(
    moment.activeTriggers.some((t) => t.code === 'REMINDER_FATIGUE_ESCALATION'),
    'Should detect REMINDER_FATIGUE_ESCALATION trigger'
  );
  assert.equal(
    moment.optimalTiming.recommendedChannel,
    'Phone Call',
    'Should escalate to Phone Call after 2+ ignored reminders'
  );
  assert.equal(moment.optimalTiming.timingAction, 'Trigger Now');
  assert.ok(moment.topRecommendation, 'Should include topRecommendation');
  assert.ok(moment.outreachPreview?.whatsapp, 'Should generate outreachPreview');
});

test('overview evaluation can skip expensive recommendation and message generation', () => {
  const moment = evaluateCustomerMoment({
    customer: {
      customerId: 'CUST-LIGHTWEIGHT',
      marketingConsent: true,
      riskScore: 0.7,
      customerSegment: 'Convenience Seeker',
    },
    vehicle: { currentMileage: 10000, purchaseDate: new Date('2024-01-01T00:00:00Z') },
    serviceOrders: [],
    appointments: [],
    campaignResponses: [],
    includeRecommendations: false,
  });

  assert.equal(moment.topRecommendation, null);
  assert.deepEqual(moment.rankedRecommendations, []);
  assert.equal(moment.outreachPreview, null);
  assert.ok(moment.triggerWindow);
});

test('evaluateCustomerMoment suppresses outreach and zeroes urgency when opted out', () => {
  const customer = {
    customerId: 'CUST-OPTOUT',
    firstName: 'Ravi',
    lastName: 'K',
    customerSegment: 'Price-Sensitive',
    preferredChannel: 'SMS',
    marketingConsent: true,
    optOut: true,
    manualSuppression: false,
    riskScore: 0.85,
  };

  const moment = evaluateCustomerMoment({
    customer,
    vehicle: { make: 'Tata', model: 'Nexon', modelYear: 2022, currentMileage: 30000 },
    serviceOrders: [],
    appointments: [],
    campaignResponses: [],
  });

  assert.equal(moment.isSuppressed, true);
  assert.equal(moment.urgencyScore, 0);
  assert.equal(moment.optimalTiming.timingAction, 'Suppressed');
  assert.equal(moment.outreachPreview, null);
});

test('unknown consent and stale interactions suppress suggestions without firing old triggers', () => {
  const moment = evaluateCustomerMoment({
    customer: {
      customerId: 'CUST-UNKNOWN-CONSENT',
      preferredChannel: 'SMS',
      riskScore: 0.9,
      optOut: false,
      manualSuppression: false,
    },
    referenceDate: new Date('2026-12-03T10:00:00Z'),
    appointments: [
      { appointmentStatus: 'No-show', scheduledDate: new Date('2026-10-01T10:00:00Z') },
    ],
    campaignResponses: [
      { sentDate: new Date('2026-10-01T10:00:00Z'), delivered: true },
      { sentDate: new Date('2026-10-02T10:00:00Z'), delivered: true },
    ],
  });

  assert.equal(moment.isSuppressed, true);
  assert.equal(moment.urgencyScore, 0);
  assert.equal(moment.optimalTiming.timingAction, 'Suppressed');
  assert.equal(moment.outreachPreview, null);
  assert.equal(moment.activeTriggers.some((trigger) => trigger.code === 'NO_SHOW_RECOVERY'), false);
  assert.equal(moment.activeTriggers.some((trigger) => trigger.code === 'REMINDER_FATIGUE_ESCALATION'), false);
});

test('simulateLiveEvent produces before/after risk & trigger comparison for NO_SHOW and ODOMETER_DUE', () => {
  const customer = {
    customerId: 'CUST-SIM-1',
    firstName: 'Ananya',
    lastName: 'Reddy',
    city: 'Hyderabad',
    dealershipId: 'DLR-HYD-01',
    customerSegment: 'Convenience Seeker',
    preferredChannel: 'WhatsApp',
    marketingConsent: true,
    optOut: false,
    manualSuppression: false,
    riskScore: 0.42,
    riskBand: 'Medium',
  };
  const vehicle = {
    vehicleId: 'VEH-SIM-1',
    make: 'Hyundai',
    model: 'Creta',
    modelYear: 2024,
    segment: 'Mid',
    currentMileage: 15000,
    purchaseDate: new Date('2024-06-01T10:00:00Z'),
  };
  const serviceOrders = [
    {
      serviceDate: new Date('2026-08-01T10:00:00Z'),
      mileageAtService: 10000,
      serviceStatus: 'Completed',
      totalAmount: 14500,
    },
  ];

  const noShowSim = simulateLiveEvent({
    eventType: 'NO_SHOW',
    customer,
    vehicle,
    serviceOrders,
    appointments: [],
    campaignResponses: [],
  });

  assert.equal(noShowSim.eventType, 'NO_SHOW');
  assert.ok(noShowSim.after.riskScore >= noShowSim.before.riskScore);
  assert.ok(noShowSim.after.activeTriggers.some((t) => t.code === 'NO_SHOW_RECOVERY'));
  assert.ok(noShowSim.after.topRecommendation);

  const odoSim = simulateLiveEvent({
    eventType: 'ODOMETER_DUE',
    customer,
    vehicle,
    serviceOrders,
    appointments: [],
    campaignResponses: [],
  });

  assert.equal(odoSim.eventType, 'ODOMETER_DUE');
  assert.ok(odoSim.after.activeTriggers.some((t) => t.code === 'ODOMETER_MILESTONE'));

  const warrantySim = simulateLiveEvent({
    eventType: 'WARRANTY_EXPIRING',
    customer,
    vehicle,
    serviceOrders,
    appointments: [],
    campaignResponses: [],
  });
  assert.equal(warrantySim.eventType, 'WARRANTY_EXPIRING');
  assert.ok(warrantySim.after.activeTriggers.some((t) => t.code === 'WARRANTY_EXPIRY_CLIFF'));

  const fatigueSim = simulateLiveEvent({
    eventType: 'REMINDER_IGNORED',
    customer,
    vehicle,
    serviceOrders,
    appointments: [],
    campaignResponses: [],
  });
  assert.equal(fatigueSim.eventType, 'REMINDER_IGNORED');
  assert.ok(fatigueSim.after.activeTriggers.some((t) => t.code === 'REMINDER_FATIGUE_ESCALATION'));
  assert.equal(fatigueSim.after.optimalTiming.recommendedChannel, 'Phone Call');
  assert.throws(
    () => simulateLiveEvent({ eventType: 'UNKNOWN_EVENT', customer, vehicle, serviceOrders }),
    /Unsupported simulation event/
  );

  const trainedSim = simulateLiveEvent({
    eventType: 'NO_SHOW',
    customer,
    vehicle,
    serviceOrders,
    referenceDate: new Date('2026-12-03T10:00:00Z'),
    modelArtifact: {
      intercept: -1,
      coefficients: { daysSinceLastService: 0.3 },
      dataSource: 'synthetic',
      modelVersion: 'test-model',
    },
  });
  assert.equal(trainedSim.before.modelSource, 'synthetic');
  assert.equal(trainedSim.after.modelSource, 'synthetic');
  assert.equal(trainedSim.after.modelVersion, 'test-model');
});

test('momentController validates required parameters for simulateEvent and runPlaybookSweep', async () => {
  const momentController = require('../controllers/momentController');

  const createMockRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (payload) => {
      res.body = payload;
      return res;
    };
    return res;
  };

  const simRes = createMockRes();
  await momentController.simulateEvent({ body: {}, user: { role: 'service_manager' } }, simRes, () => {});
  assert.equal(simRes.statusCode, 400);
  assert.match(simRes.body.message, /required/i);

  const invalidEventRes = createMockRes();
  await momentController.simulateEvent(
    { body: { customerId: 'CUST-TEST', eventType: 'NOT_A_REAL_EVENT' }, user: { role: 'service_manager' } },
    invalidEventRes,
    () => {}
  );
  assert.equal(invalidEventRes.statusCode, 400);
  assert.match(invalidEventRes.body.message, /Unsupported eventType/);

  const sweepRes = createMockRes();
  await momentController.runPlaybookSweep(
    { body: { enabledRuleIds: [] }, query: {}, user: { role: 'service_manager' } },
    sweepRes,
    () => {}
  );
  assert.equal(sweepRes.statusCode, 400);
  assert.match(sweepRes.body.message, /playbook rule/i);

  const malformedSweepRes = createMockRes();
  await momentController.runPlaybookSweep(
    { body: { enabledRuleIds: 'RULE_PRE_DUE_INTERCEPT' }, query: {}, user: { role: 'service_manager' } },
    malformedSweepRes,
    () => {}
  );
  assert.equal(malformedSweepRes.statusCode, 400);
  assert.match(malformedSweepRes.body.message, /must be an array/i);

  const invalidCapRes = createMockRes();
  await momentController.runPlaybookSweep(
    { body: { enabledRuleIds: ['RULE_PRE_DUE_INTERCEPT'], maxToQueue: 26 }, query: {}, user: { role: 'service_manager' } },
    invalidCapRes,
    () => {}
  );
  assert.equal(invalidCapRes.statusCode, 400);
  assert.match(invalidCapRes.body.message, /maxToQueue/);
});
