const mongoose = require('mongoose');
const {
  INTERVENTION_TYPES,
  CHANNEL_TYPES,
  INTERVENTION_STATUSES,
  OUTCOME_STATUSES,
  CONTROL_ASSIGNMENTS,
} = require('../config/constants');

const interventionSchema = new mongoose.Schema(
  {
    interventionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    customerId: {
      type: String,
      required: true,
      index: true,
    },
    vehicleId: {
      type: String,
      required: true,
      index: true,
    },
    dealershipId: {
      type: String,
      required: true,
      index: true,
    },
    campaignId: {
      type: String,
      default: null,
      index: true,
    },
    interventionType: {
      type: String,
      enum: INTERVENTION_TYPES,
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: CHANNEL_TYPES,
      required: true,
    },
    offerCost: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    baselineRecoveryProbability: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    incrementalRecoveryProbability: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    expectedRecoverableRevenue: {
      type: Number,
      default: 0,
      min: 0,
    },
    expectedValueAfterCost: {
      type: Number,
      default: 0,
    },
    recommendedRank: {
      type: Number,
      default: 1,
      min: 1,
    },
    decisionStatus: {
      type: String,
      enum: INTERVENTION_STATUSES,
      default: 'Recommended',
      index: true,
    },
    recommendedReason: {
      type: String,
      default: '',
    },
    outreachDraft: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    alternativeActions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    sentDate: {
      type: Date,
      default: null,
    },
    outcomeStatus: {
      type: String,
      enum: OUTCOME_STATUSES,
      default: 'Pending',
      index: true,
    },
    appointmentBooked: {
      type: Boolean,
      default: false,
    },
    serviceCompleted: {
      type: Boolean,
      default: false,
    },
    revenueRecovered: {
      type: Number,
      default: 0,
      min: 0,
    },
    controlAssignment: {
      type: String,
      enum: CONTROL_ASSIGNMENTS,
      default: 'Treatment',
      index: true,
    },
    createdBy: {
      type: String,
      default: 'recommendation-engine',
    },
  },
  {
    timestamps: true,
  }
);

interventionSchema.index({ dealershipId: 1, decisionStatus: 1 });
interventionSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Intervention', interventionSchema);
