const mongoose = require('mongoose');
const { SERVICE_STATUSES } = require('../config/constants');

const serviceOrderSchema = new mongoose.Schema({
  serviceOrderId: {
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
  serviceDate: {
    type: Date,
    required: true,
    index: true,
  },
  serviceType: {
    type: String,
    required: true,
    trim: true,
  },
  mileageAtService: {
    type: Number,
    required: true,
    min: 0,
  },
  laborRevenue: {
    type: Number,
    required: true,
    min: 0,
  },
  partsRevenue: {
    type: Number,
    required: true,
    min: 0,
  },
  totalRevenue: {
    type: Number,
    required: true,
    min: 0,
  },
  technicianId: {
    type: String,
    required: true,
    trim: true,
  },
  serviceStatus: {
    type: String,
    enum: SERVICE_STATUSES,
    default: 'Completed',
  },
  customerSatisfactionScore: {
    type: Number,
    min: 1,
    max: 5,
    default: 4,
  },
  recommendedWorkDeclined: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

serviceOrderSchema.index({ customerId: 1, serviceDate: -1 });

module.exports = mongoose.model('ServiceOrder', serviceOrderSchema);
