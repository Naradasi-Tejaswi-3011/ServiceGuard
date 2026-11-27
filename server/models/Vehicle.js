const mongoose = require('mongoose');
const {
  VEHICLE_SEGMENTS,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
} = require('../config/constants');

const vehicleSchema = new mongoose.Schema({
  vehicleId: {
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
  make: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  model: {
    type: String,
    required: true,
    trim: true,
  },
  variant: {
    type: String,
    default: '',
    trim: true,
  },
  modelYear: {
    type: Number,
    required: true,
    min: 2005,
    max: 2030,
  },
  fuelType: {
    type: String,
    enum: FUEL_TYPES,
    default: 'Petrol',
  },
  transmission: {
    type: String,
    enum: TRANSMISSION_TYPES,
    default: 'Manual',
  },
  purchaseDate: {
    type: Date,
    required: true,
  },
  purchasePrice: {
    type: Number,
    required: true,
    min: 0,
  },
  currentMileage: {
    type: Number,
    required: true,
    min: 0,
  },
  warrantyEndDate: {
    type: Date,
    required: true,
  },
  vehicleSegment: {
    type: String,
    enum: VEHICLE_SEGMENTS,
    required: true,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Vehicle', vehicleSchema);
