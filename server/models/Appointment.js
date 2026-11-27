const mongoose = require('mongoose');
const { APPOINTMENT_STATUSES, APPOINTMENT_CHANNELS } = require('../config/constants');

const appointmentSchema = new mongoose.Schema({
  appointmentId: {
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
  scheduledDate: {
    type: Date,
    required: true,
    index: true,
  },
  appointmentChannel: {
    type: String,
    enum: APPOINTMENT_CHANNELS,
    default: 'WhatsApp',
  },
  appointmentStatus: {
    type: String,
    enum: APPOINTMENT_STATUSES,
    required: true,
    index: true,
  },
  noShowFlag: {
    type: Boolean,
    default: false,
  },
  rescheduleCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

appointmentSchema.index({ customerId: 1, scheduledDate: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
