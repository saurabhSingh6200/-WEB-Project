const mongoose = require('mongoose');
const Therapy = require('./models/Therapy');
const Patient = require('./models/Patient');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ayursutra';

const therapies = [
  { name: 'Snehana (Oleation)', phase: 'Purvakarma', durationMin: 45, description: 'Internal/external oleation to loosen toxins before cleansing.' },
  { name: 'Swedana (Steam therapy)', phase: 'Purvakarma', durationMin: 30, description: 'Sudation to liquefy and mobilise doshas.' },
  { name: 'Abhyanga (Oil massage)', phase: 'Purvakarma', durationMin: 60, description: 'Full-body warm medicated oil massage.' },
  { name: 'Vamana', phase: 'Pradhanakarma', durationMin: 120, description: 'Therapeutic emesis, mainly for Kapha disorders.', precautions: 'Not for pregnancy, cardiac disease, or severe weakness.' },
  { name: 'Virechana', phase: 'Pradhanakarma', durationMin: 120, description: 'Therapeutic purgation, mainly for Pitta disorders.', precautions: 'Avoid in pregnancy, diarrhoea, rectal prolapse.' },
  { name: 'Basti (Medicated enema)', phase: 'Pradhanakarma', durationMin: 90, description: 'Medicated enema, primary therapy for Vata disorders.' },
  { name: 'Nasya', phase: 'Pradhanakarma', durationMin: 40, description: 'Nasal administration of medicated oils for head and neck disorders.' },
  { name: 'Raktamokshana', phase: 'Pradhanakarma', durationMin: 60, description: 'Bloodletting for blood-borne and skin disorders.' },
  { name: 'Shirodhara', phase: 'Paschatkarma', durationMin: 50, description: 'Continuous stream of warm oil over the forehead.' },
  { name: 'Samsarjana Krama (Diet plan)', phase: 'Paschatkarma', durationMin: 20, description: 'Graded post-therapy diet to rebuild digestive fire.' }
];

(async () => {
  await mongoose.connect(MONGO_URI);
  await Therapy.deleteMany({});
  await Therapy.insertMany(therapies);
  if (!(await Patient.countDocuments())) {
    await Patient.create({ name: 'Sample Patient', age: 38, gender: 'Female', phone: '9999999999', prakriti: 'Pitta', condition: 'Chronic acidity', status: 'Active' });
  }
  console.log('Seeded', therapies.length, 'therapies');
  await mongoose.disconnect();
})();
