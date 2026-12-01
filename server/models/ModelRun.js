const mongoose = require('mongoose');

const featureImportanceSchema = new mongoose.Schema(
  {
    feature: { type: String, required: true },
    weight: { type: Number, required: true },
    importance: { type: Number, required: true },
  },
  { _id: false }
);

const modelRunSchema = new mongoose.Schema({
  runId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true,
  },
  runDate: {
    type: Date,
    default: Date.now,
    index: true,
  },
  modelVersion: {
    type: String,
    default: 'sg-logreg-v1.2',
  },
  modelType: { type: String, default: 'Fixed-weight demo scoring' },
  trainingMethod: { type: String, default: 'heuristic_proxy' },
  dataSource: { type: String, enum: ['synthetic', 'production', 'unknown'], default: 'unknown' },
  labelDefinition: { type: String, default: '' },
  evaluationNotes: { type: String, default: '' },
  evaluationThreshold: { type: Number, min: 0, max: 1, default: 0.7 },
  businessMetrics: { type: mongoose.Schema.Types.Mixed, default: {} },
  thresholdMetrics: { type: mongoose.Schema.Types.Mixed, default: [] },
  calibrationMetrics: { type: mongoose.Schema.Types.Mixed, default: {} },
  classCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
  modelArtifact: { type: mongoose.Schema.Types.Mixed, default: null },
  trainingRecords: {
    type: Number,
    required: true,
    min: 0,
  },
  testRecords: {
    type: Number,
    required: true,
    min: 0,
  },
  rocAuc: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
  },
  prAuc: {
    type: Number,
    min: 0,
    max: 1,
  },
  precision: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
  },
  recall: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
  },
  f1Score: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
  },
  accuracy: {
    type: Number,
    required: true,
    min: 0,
    max: 1,
  },
  confusionMatrix: {
    truePositive: { type: Number, default: 0 },
    falsePositive: { type: Number, default: 0 },
    trueNegative: { type: Number, default: 0 },
    falseNegative: { type: Number, default: 0 },
  },
  featureImportance: {
    type: [featureImportanceSchema],
    default: [],
  },
  riskDistribution: {
    low: { type: Number, default: 0 },
    medium: { type: Number, default: 0 },
    high: { type: Number, default: 0 },
  },
  dataQualityIssues: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  createdBy: {
    type: String,
    default: 'system',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('ModelRun', modelRunSchema);
