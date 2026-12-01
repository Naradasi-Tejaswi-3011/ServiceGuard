const mongoose = require('mongoose');
const {
  CAMPAIGN_TYPES,
  CAMPAIGN_STATUSES,
  CHANNEL_TYPES,
} = require('../config/constants');

const campaignSchema = new mongoose.Schema({
  campaignId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  campaignType: {
    type: String,
    enum: CAMPAIGN_TYPES,
    required: true,
  },
  channel: {
    type: String,
    enum: CHANNEL_TYPES,
    required: true,
  },
  offerType: {
    type: String,
    required: true,
    trim: true,
  },
  sendDate: {
    type: Date,
    required: true,
    index: true,
  },
  costPerContact: {
    type: Number,
    default: 100,
    min: 0,
  },
  controlPercentage: {
    type: Number,
    default: 10,
    min: 0,
    max: 50,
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
  dealershipId: {
    type: String,
    default: 'ALL',
    index: true,
  },
  targetSegment: {
    type: String,
    default: 'ALL',
  },
  targetRiskBand: {
    type: String,
    default: 'ALL',
  },
  status: {
    type: String,
    enum: CAMPAIGN_STATUSES,
    default: 'Draft',
    index: true,
  },
  createdBy: {
    type: String,
    default: 'system',
  },
  totalTargeted: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalSent: {
    type: Number,
    default: 0,
    min: 0,
  },
  treatmentCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  controlCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  delivered: {
    type: Number,
    default: 0,
    min: 0,
  },
  opened: {
    type: Number,
    default: 0,
    min: 0,
  },
  clicked: {
    type: Number,
    default: 0,
    min: 0,
  },
  booked: {
    type: Number,
    default: 0,
    min: 0,
  },
  completed: {
    type: Number,
    default: 0,
    min: 0,
  },
  revenueRecovered: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalCost: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Campaign', campaignSchema);
