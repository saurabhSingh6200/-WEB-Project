const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required'], trim: true },
  age: { type: Number, min: 0, max: 120 },
  gender: { type: String, enum: ['Male', 'Female', 'Other'] },
  phone: { type: String, trim: true },
  prakriti: { type: String, enum: ['Vata', 'Pitta', 'Kapha', 'Vata-Pitta', 'Pitta-Kapha', 'Vata-Kapha', 'Tridosha'] },
  condition: { type: String, trim: true },       // chief complaint / diagnosis
  medicalHistory: { type: String, trim: true },
  allergies: { type: String, trim: true },
  status: { type: String, enum: ['Active', 'Completed', 'On Hold'], default: 'Active' }
}, { timestamps: true });

module.exports = mongoose.model('Patient', patientSchema);
