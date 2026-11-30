const express = require('express');
const router = express.Router();
const Patient = require('../models/Patient');
const Therapy = require('../models/Therapy');
const TreatmentPlan = require('../models/TreatmentPlan');
const Appointment = require('../models/Appointment');

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Generic CRUD builder
function crud(path, Model, populate = '', sort = { createdAt: -1 }) {
  router.get(`/${path}`, wrap(async (req, res) => {
    const query = Model.find(req.query.q ? { name: new RegExp(req.query.q, 'i') } : {});
    res.json(await (populate ? query.populate(populate) : query).sort(sort));
  }));
  router.get(`/${path}/:id`, wrap(async (req, res) => {
    const query = Model.findById(req.params.id);
    const doc = await (populate ? query.populate(populate) : query);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  }));
  router.post(`/${path}`, wrap(async (req, res) => {
    const doc = await Model.create(req.body);
    res.status(201).json(populate ? await doc.populate(populate) : doc);
  }));
  router.put(`/${path}/:id`, wrap(async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).populate(populate);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  }));
  router.delete(`/${path}/:id`, wrap(async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted' });
  }));
}

crud('patients', Patient);
crud('therapies', Therapy, '', { phase: 1, name: 1 });
crud('plans', TreatmentPlan, 'patient', { startDate: -1 });
crud('appointments', Appointment, 'patient therapy', { date: 1, slot: 1 });

// Slots already taken by a therapist on a date (used by the booking form)
router.get('/availability', wrap(async (req, res) => {
  const { date, therapist } = req.query;
  if (!date || !therapist) return res.json({ booked: [] });
  const day = new Date(date);
  const next = new Date(day); next.setDate(day.getDate() + 1);
  const booked = await Appointment.find({ therapist, date: { $gte: day, $lt: next }, status: { $ne: 'Cancelled' } }).distinct('slot');
  res.json({ booked, allSlots: Appointment.SLOTS });
}));

// Dashboard numbers
router.get('/dashboard', wrap(async (req, res) => {
  const ds = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : new Date().toISOString().slice(0, 10);
  const start = new Date(ds);
  const end = new Date(start); end.setUTCDate(start.getUTCDate() + 1);
  const [patients, activePatients, therapies, todays, upcoming] = await Promise.all([
    Patient.countDocuments(),
    Patient.countDocuments({ status: 'Active' }),
    Therapy.countDocuments(),
    Appointment.find({ date: { $gte: start, $lt: end } }).populate('patient therapy').sort({ slot: 1 }),
    Appointment.countDocuments({ date: { $gte: end }, status: 'Scheduled' })
  ]);
  res.json({ patients, activePatients, therapies, upcoming, todays });
}));

module.exports = router;
