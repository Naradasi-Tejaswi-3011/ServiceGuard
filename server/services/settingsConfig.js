const SystemSetting = require('../models/SystemSetting');
const { DEFAULT_SETTINGS } = require('../config/constants');

const mergeSupportedOfferCosts = (configured = {}) => {
  const result = { ...DEFAULT_SETTINGS.offerCosts };
  Object.keys(result).forEach((key) => {
    const value = Number(configured[key]);
    if (Number.isFinite(value) && value >= 0) result[key] = value;
  });
  return result;
};

const getSettingsConfig = async () => {
  const doc = await SystemSetting.findOne({ key: 'global' }).lean();
  const config = doc?.config || {};
  return {
    ...DEFAULT_SETTINGS,
    ...config,
    offerCosts: mergeSupportedOfferCosts(config.offerCosts),
  };
};

module.exports = {
  getSettingsConfig,
  mergeSupportedOfferCosts,
};
