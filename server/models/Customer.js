const mongoose = require('mongoose');
const {
  CUSTOMER_SEGMENTS,
  CUSTOMER_STATUSES,
  CHANNEL_TYPES,
  RISK_BAND_VALUES,
  RISK_BANDS,
  UPLIFT_SEGMENTS,
} = require('../config/constants');

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    phoneMasked: {
      type: String,
      required: true,
      trim: true,
    },
    emailMasked: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    dealershipId: {
      type: String,
      required: true,
      index: true,
    },
    customerSegment: {
      type: String,
      enum: CUSTOMER_SEGMENTS,
      required: true,
      index: true,
    },
    acquisitionDate: {
      type: Date,
      required: true,
    },
    preferredChannel: {
      type: String,
      enum: CHANNEL_TYPES,
      default: 'WhatsApp',
    },
    marketingConsent: {
      type: Boolean,
      default: true,
    },
    optOut: {
      type: Boolean,
      default: false,
    },
    manualSuppression: {
      type: Boolean,
      default: false,
    },
    lifetimeValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    customerStatus: {
      type: String,
      enum: CUSTOMER_STATUSES,
      default: 'Active',
      index: true,
    },
    dataOrigin: {
      type: String,
      enum: ['synthetic', 'production', 'unknown'],
      default: 'unknown',
      index: true,
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
      index: true,
    },
    riskBand: {
      type: String,
      enum: RISK_BAND_VALUES,
      default: RISK_BANDS.LOW,
      index: true,
    },
    revenueAtRisk: {
      type: Number,
      default: 0,
      min: 0,
    },
    forecastAnnualRevenue: {
      type: Number,
      default: 0,
      min: 0,
    },
    recommendedAction: {
      type: String,
      default: '',
    },
    upliftSegment: {
      type: String,
      enum: UPLIFT_SEGMENTS,
      default: 'Persuadable',
    },
    topRiskDrivers: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    lastModelRunAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.index({ dealershipId: 1, riskBand: 1 });
customerSchema.index({ firstName: 'text', lastName: 'text', city: 'text', customerId: 'text' });

module.exports = mongoose.model('Customer', customerSchema);
