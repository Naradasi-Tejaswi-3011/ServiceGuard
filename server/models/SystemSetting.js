const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    config: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.SystemSetting ||
  mongoose.model('SystemSetting', systemSettingSchema);
