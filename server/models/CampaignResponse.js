const mongoose = require('mongoose');
const { CONTROL_ASSIGNMENTS } = require('../config/constants');

const campaignResponseSchema = new mongoose.Schema({
  responseId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true,
  },
  campaignId: {
    type: String,
    required: true,
    index: true,
  },
  customerId: {
    type: String,
    required: true,
    index: true,
  },
  controlAssignment: {
    type: String,
    enum: CONTROL_ASSIGNMENTS,
    default: 'Treatment',
    index: true,
  },
  bookingAttributionDays: {
    type: Number,
    default: 14,
    min: 1,
    max: 90,
  },
  serviceAttributionDays: {
    type: Number,
    default: 30,
    min: 1,
    max: 90,
  },
  sentDate: {
    type: Date,
    required: true,
    index: true,
  },
  delivered: {
    type: Boolean,
    default: true,
  },
  opened: {
    type: Boolean,
    default: false,
  },
  clicked: {
    type: Boolean,
    default: false,
  },
  replied: {
    type: Boolean,
    default: false,
  },
  appointmentBooked: {
    type: Boolean,
    default: false,
  },
  serviceCompleted: {
    type: Boolean,
    default: false,
  },
  revenueAttributed: {
    type: Number,
    default: 0,
    min: 0,
  },
  responseWindowDays: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

campaignResponseSchema.index({ campaignId: 1, customerId: 1 });

module.exports = mongoose.model('CampaignResponse', campaignResponseSchema);
