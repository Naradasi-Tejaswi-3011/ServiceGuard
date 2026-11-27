const { VEHICLE_SEGMENT_REVENUE } = require('../config/constants');

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const forecastAnnualRevenue = (vehicle = null, serviceHistory = []) => {
  const segment = vehicle?.vehicleSegment || 'Mid';
  const segmentBounds = VEHICLE_SEGMENT_REVENUE[segment] || VEHICLE_SEGMENT_REVENUE.Mid;

  const currentYear = new Date().getFullYear();
  const modelYear = Number(vehicle?.modelYear || currentYear - 2);
  const vehicleAgeYears = Math.max(0, currentYear - modelYear);
  const currentMileage = Number(vehicle?.currentMileage || 20000);

  // Older and higher-mileage vehicles require progressively higher annual maintenance
  let ageMultiplier = 1.0;
  if (vehicleAgeYears <= 1) ageMultiplier = 0.85;
  else if (vehicleAgeYears === 2) ageMultiplier = 0.96;
  else if (vehicleAgeYears <= 4) ageMultiplier = 1.08;
  else if (vehicleAgeYears <= 6) ageMultiplier = 1.18;
  else ageMultiplier = 1.24;

  const mileageMultiplier = clamp(0.92 + (currentMileage / 100000) * 0.3, 0.92, 1.25);

  const modelForecast = segmentBounds.avg * ageMultiplier * mileageMultiplier;

  const completedHistory = (serviceHistory || []).filter(
    (s) => !s.serviceStatus || s.serviceStatus === 'Completed'
  );

  let blendedForecast = modelForecast;
  if (completedHistory.length > 0) {
    const avgOrderSpend =
      completedHistory.reduce((sum, o) => sum + Number(o.totalRevenue || 0), 0) /
      completedHistory.length;
    // Assume ~1.6 annual service visits per year on average
    const annualizedHistorical = avgOrderSpend * 1.6;
    blendedForecast = modelForecast * 0.55 + annualizedHistorical * 0.45;
  }

  return Math.round(clamp(blendedForecast, segmentBounds.min, segmentBounds.max * 1.15));
};

const calculateRevenueAtRisk = (customer = {}, vehicle = null, serviceOrders = []) => {
  const segment = vehicle?.vehicleSegment || 'Mid';
  const segmentRange = VEHICLE_SEGMENT_REVENUE[segment] || VEHICLE_SEGMENT_REVENUE.Mid;

  const forecastAnnual = forecastAnnualRevenue(vehicle, serviceOrders);

  const completedOrders = (serviceOrders || [])
    .filter((o) => !o.serviceStatus || o.serviceStatus === 'Completed')
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate));

  const historicalAvgOrder =
    completedOrders.length > 0
      ? completedOrders.reduce((sum, o) => sum + Number(o.totalRevenue || 0), 0) /
        completedOrders.length
      : Math.round(forecastAnnual * 0.58);

  const hasDeclinedWork = completedOrders
    .slice(0, 2)
    .some((o) => o.recommendedWorkDeclined === true);

  const deferredWorkValue = hasDeclinedWork
    ? Math.round(historicalAvgOrder * 0.35)
    : 0;

  const expectedNextService = Math.round(
    clamp(historicalAvgOrder * 0.7 + forecastAnnual * 0.3 + deferredWorkValue, segmentRange.min * 0.45, segmentRange.max)
  );

  const riskScore = clamp(Number(customer.riskScore ?? 0.5), 0, 1);
  const grossExposure = forecastAnnual + deferredWorkValue * 0.5;
  const revenueAtRisk = Math.round(grossExposure * riskScore);

  let riskExposure = 'Low';
  if ((riskScore >= 0.7 && revenueAtRisk >= 14000) || revenueAtRisk >= 30000) {
    riskExposure = 'Critical';
  } else if (revenueAtRisk >= 13000 || riskScore >= 0.65) {
    riskExposure = 'High';
  } else if (revenueAtRisk >= 6000 || riskScore >= 0.4) {
    riskExposure = 'Moderate';
  }

  return {
    forecastAnnual,
    expectedNextService,
    revenueAtRisk,
    riskExposure,
    deferredWorkValue,
    segment,
    segmentRange,
    currency: 'INR',
  };
};

module.exports = {
  VEHICLE_SEGMENT_REVENUE,
  forecastAnnualRevenue,
  calculateRevenueAtRisk,
};
