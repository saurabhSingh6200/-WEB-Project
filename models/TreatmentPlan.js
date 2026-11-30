const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: [true, 'Patient is required'] },
  name: { type: String, required: [true, 'Plan name is required'], trim: true },
  startDate: { type: Date, required: [true, 'Start date is required'] },
  durationDays: { type: Number, default: 21, min: 1 },
  notes: { type: String, trim: true },
  status: { type: String, enum: ['Planned', 'Ongoing', 'Completed', 'Cancelled'], default: 'Planned' }
}, { timestamps: true });

module.exports = mongoose.model('TreatmentPlan', planSchema);
