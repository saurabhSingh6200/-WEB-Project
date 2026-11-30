# AyurSutra – Panchakarma Patient Management & Therapy Scheduling

Stack: HTML, CSS, JavaScript • Node.js • Express.js • MongoDB • Mongoose • MongoDB Compass

## Run
1. Install Node.js (v18+) and MongoDB Community Server (running on port 27017).
2. `npm install`
3. `npm run seed`   (loads the Panchakarma therapies)
4. `npm start`      → open http://localhost:3000

## View the database in Compass
Connect to `mongodb://127.0.0.1:27017` and open the `ayursutra` database.
Collections: patients, therapies, treatmentplans, appointments.

## REST API
GET/POST `/api/patients`, `/api/therapies`, `/api/plans`, `/api/appointments`
GET/PUT/DELETE `/api/<resource>/:id`
GET `/api/availability?date=YYYY-MM-DD&therapist=Name`
GET `/api/dashboard`
