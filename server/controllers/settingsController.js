const { v4: uuidv4 } = require('uuid');
const AuditLog = require('../models/AuditLog');
const SystemSetting = require('../models/SystemSetting');
const { DEFAULT_SETTINGS, ROLES } = require('../config/constants');
const { mergeSupportedOfferCosts } = require('../services/settingsConfig');

const getSettings = async (req, res, next) => {
  try {
    const doc = await SystemSetting.findOne({ key: 'global' }).lean();

    return res.status(200).json({
      success: true,
      data: {
        ...DEFAULT_SETTINGS,
        ...(doc?.config || {}),
        offerCosts: mergeSupportedOfferCosts(doc?.config?.offerCosts),
        updatedAt: doc?.updatedAt || null,
        updatedBy: doc?.updatedBy || 'system',
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const logs = await AuditLog.find()
      .select('logId actorId actorRole action entityType entityId beforeState afterState reason createdAt')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      data: { logs },
    });
  } catch (err) {
    return next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const incoming = req.body || {};
    if (typeof incoming !== 'object' || Array.isArray(incoming)) {
      return res.status(400).json({
        success: false,
        message: 'Settings must be provided as an object.',
      });
    }

    const allowedKeys = new Set([...Object.keys(DEFAULT_SETTINGS), 'consentRules']);
    const unknownKeys = Object.keys(incoming).filter((key) => !allowedKeys.has(key));
    if (unknownKeys.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Unsupported setting(s): ${unknownKeys.join(', ')}.`,
      });
    }

    if (
      req.user?.role === ROLES.SERVICE_MANAGER &&
      Object.keys(incoming).some((key) => !['offerCosts', 'consentRules'].includes(key))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Service Managers may update only offer costs and consent rules.',
      });
    }

    if (incoming.offerCosts !== undefined) {
      if (
        !incoming.offerCosts ||
        typeof incoming.offerCosts !== 'object' ||
        Array.isArray(incoming.offerCosts) ||
        Object.entries(incoming.offerCosts).some(
          ([key, value]) =>
            !Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS.offerCosts, key) ||
            value === null ||
            value === '' ||
            !Number.isFinite(Number(value)) ||
            Number(value) < 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Offer costs must use supported intervention types and non-negative numeric values.',
        });
      }
    }

    if (incoming.consentRules !== undefined) {
      const validConsentKeys = ['enforceOptIn', 'respectDndRegistry', 'requireHumanApproval'];
      if (
        !incoming.consentRules ||
        typeof incoming.consentRules !== 'object' ||
        Array.isArray(incoming.consentRules) ||
        Object.entries(incoming.consentRules).some(
          ([key, value]) => !validConsentKeys.includes(key) || typeof value !== 'boolean'
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Consent rules may contain only supported boolean controls.',
        });
      }
      if (incoming.consentRules.requireHumanApproval === false) {
        return res.status(400).json({
          success: false,
          message: 'Human approval is required before any simulated outreach outcome can be recorded.',
        });
      }
    }

    const existing = await SystemSetting.findOne({ key: 'global' }).lean();
    const prevConfig = {
      ...(existing?.config || DEFAULT_SETTINGS),
      offerCosts: mergeSupportedOfferCosts(existing?.config?.offerCosts),
    };

    const mergedConfig = {
      ...DEFAULT_SETTINGS,
      ...prevConfig,
      ...incoming,
      riskThresholds: {
        ...DEFAULT_SETTINGS.riskThresholds,
        ...(prevConfig.riskThresholds || {}),
        ...(incoming.riskThresholds || {}),
      },
      offerCosts: {
        ...DEFAULT_SETTINGS.offerCosts,
        ...(prevConfig.offerCosts || {}),
        ...(incoming.offerCosts || {}),
      },
    };

    const updated = await SystemSetting.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          config: mergedConfig,
          updatedBy: req.user?.email || 'system',
        },
      },
      { upsert: true, new: true }
    );

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: req.user ? String(req.user._id) : 'system',
      actorRole: req.user ? req.user.role : 'admin',
      action: 'SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      entityId: 'global',
      beforeState: prevConfig,
      afterState: mergedConfig,
      reason: 'Updated ServiceGuard configuration settings',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      data: updated.config,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getSettings,
  getAuditLogs,
  updateSettings,
};
