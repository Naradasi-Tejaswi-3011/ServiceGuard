const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const AuditLog = require('../models/AuditLog');
const { DEFAULT_SETTINGS } = require('../config/constants');

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    config: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

const SystemSetting =
  mongoose.models.SystemSetting || mongoose.model('SystemSetting', settingSchema);

const getSettings = async (req, res, next) => {
  try {
    let doc = await SystemSetting.findOne({ key: 'global' }).lean();
    if (!doc) {
      doc = await SystemSetting.create({
        key: 'global',
        config: DEFAULT_SETTINGS,
        updatedBy: 'system',
      });
      doc = doc.toObject();
    }

    return res.status(200).json({
      success: true,
      data: {
        ...DEFAULT_SETTINGS,
        ...doc.config,
        updatedAt: doc.updatedAt,
        updatedBy: doc.updatedBy,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const incoming = req.body || {};
    const existing = await SystemSetting.findOne({ key: 'global' }).lean();
    const prevConfig = existing?.config || { ...DEFAULT_SETTINGS };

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
  updateSettings,
};
