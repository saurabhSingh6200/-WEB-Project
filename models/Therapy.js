const mongoose = require('mongoose');

const therapySchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Therapy name is required'], unique: true, trim: true },
  phase: { type: String, enum: ['Purvakarma', 'Pradhanakarma', 'Paschatkarma'], required: true },
  durationMin: { type: Number, default: 60, min: 10 },
  description: { type: String, trim: true },
  precautions: { type: String, trim: true }
}, { timestamps: true });

module.exports = mongoose.model('Therapy', therapySchema);
