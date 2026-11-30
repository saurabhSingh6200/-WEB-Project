const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ayursutra';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', require('./routes/app'));

// Central error handler
app.use((err, req, res, next) => {
  console.error(err.message);
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    if (fields.some(field => ['therapist', 'patient', 'slot', 'date'].includes(field))) {
      return res.status(409).json({ error: 'That therapist/patient already has a booking in this slot.' });
    }
    return res.status(409).json({ error: 'A record with this value already exists.' });
  }
  if (err.name === 'ValidationError') return res.status(400).json({ error: Object.values(err.errors).map(e => e.message).join(', ') });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid ID or value.' });
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

mongoose.connect(MONGO_URI)
  .then(async () => {
    const removeObsoleteUniqueIndexes = async (collectionName, obsoleteNames) => {
      const collection = mongoose.connection.db.collection(collectionName);
      const exists = await mongoose.connection.db.listCollections({ name: collectionName }, { nameOnly: true }).hasNext();
      if (!exists) return;
      const indexes = await collection.indexes();
      for (const index of indexes) {
        if (index.unique && obsoleteNames.includes(index.name)) {
          await collection.dropIndex(index.name);
          console.log(`Removed obsolete unique index ${collectionName}.${index.name}`);
        }
      }
    };

    await removeObsoleteUniqueIndexes('patients', ['id_1']);
    await removeObsoleteUniqueIndexes('appointments', [
      'id_1',
      'date_1_doctor_1_room_1_patient_1'
    ]);

    console.log('MongoDB connected:', MONGO_URI);
    app.listen(PORT, () => console.log(`AyurSutra running at http://localhost:${PORT}`));
  })
  .catch(err => { console.error('MongoDB connection failed:', err.message); process.exit(1); });
