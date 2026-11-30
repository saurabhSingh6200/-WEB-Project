const mongoose = require('mongoose');

const SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

const appointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: [true, 'Patient is required'] },
  therapy: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapy', required: [true, 'Therapy is required'] },
  plan: { type: mongoose.Schema.Types.ObjectId, ref: 'TreatmentPlan' },
  therapist: { type: String, required: [true, 'Therapist is required'], trim: true },
  date: { type: Date, required: [true, 'Date is required'] },
  slot: { type: String, enum: SLOTS, required: [true, 'Time slot is required'] },
  status: { type: String, enum: ['Scheduled', 'Completed', 'Cancelled', 'No-show'], default: 'Scheduled' },
  notes: { type: String, trim: true }
}, { timestamps: true });

// Prevent double booking: one therapist per date+slot
appointmentSchema.index({ therapist: 1, date: 1, slot: 1 }, { unique: true });
// Prevent a patient having two therapies in the same date+slot
appointmentSchema.index({ patient: 1, date: 1, slot: 1 }, { unique: true });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.SLOTS = SLOTS;
