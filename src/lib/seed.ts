// Database seed script — populates realistic demo data for Varanasi District
// 8 facilities: 2 District Hospitals, 3 CHCs, 3 PHCs
// Run via: node -r ts-node/register src/lib/seed.ts  OR via API /api/seed

import getDb from './db';
import { hashPassword } from './auth';
import bcrypt from 'bcryptjs';

export async function seedDatabase() {
  const db = getDb();

  // Check if already seeded
  const count = (db.prepare('SELECT COUNT(*) as c FROM facilities').get() as {c: number}).c;
  if (count > 0) return { message: 'Already seeded', seeded: false };

  // ============================================================
  // FACILITIES
  // ============================================================
  const facilitiesData = [
    { name: 'District Hospital Varanasi', type: 'District Hospital', lat: 25.3176, lng: 82.9739, beds_total: 300, contact: '0542-2220100' },
    { name: 'District Hospital Chandauli', type: 'District Hospital', lat: 25.2670, lng: 83.2700, beds_total: 200, contact: '0542-2220200' },
    { name: 'CHC Ramnagar', type: 'CHC', lat: 25.2710, lng: 83.0283, beds_total: 50, contact: '0542-2222001' },
    { name: 'CHC Mirzapur Road', type: 'CHC', lat: 25.2110, lng: 82.8620, beds_total: 50, contact: '0542-2222002' },
    { name: 'CHC Pindra', type: 'CHC', lat: 25.4180, lng: 82.8090, beds_total: 30, contact: '0542-2222003' },
    { name: 'PHC Kashi Vidyapeeth', type: 'PHC', lat: 25.3050, lng: 82.9410, beds_total: 10, contact: '0542-2223001' },
    { name: 'PHC Sarnath', type: 'PHC', lat: 25.3744, lng: 83.0234, beds_total: 10, contact: '0542-2223002' },
    { name: 'PHC Bhadohi', type: 'PHC', lat: 25.3997, lng: 82.5697, beds_total: 10, contact: '0542-2223003' },
  ];

  const facilityInsert = db.prepare(`
    INSERT INTO facilities (name, type, district, lat, lng, beds_total, contact)
    VALUES (?, ?, 'Varanasi', ?, ?, ?, ?)
  `);

  const facilityIds: number[] = [];
  for (const f of facilitiesData) {
    const result = facilityInsert.run(f.name, f.type, f.lat, f.lng, f.beds_total, f.contact);
    facilityIds.push(result.lastInsertRowid as number);
  }

  // ============================================================
  // USERS (one per role + extras per facility)
  // ============================================================
  const passwordHash = bcrypt.hashSync('password123', 10);
  const usersData = [
    { username: 'admin', password_hash: bcrypt.hashSync('admin123', 10), name: 'Dr. Priya Sharma', role: 'DISTRICT_ADMIN', facility_id: null },
    { username: 'officer', password_hash: bcrypt.hashSync('officer123', 10), name: 'Dr. Amit Verma', role: 'MEDICAL_OFFICER', facility_id: facilityIds[0] },
    { username: 'doctor', password_hash: bcrypt.hashSync('doctor123', 10), name: 'Dr. Sunita Rai', role: 'DOCTOR', facility_id: facilityIds[0] },
    { username: 'nurse', password_hash: bcrypt.hashSync('nurse123', 10), name: 'Nurse Kavita Singh', role: 'NURSE', facility_id: facilityIds[0] },
    { username: 'pharma', password_hash: bcrypt.hashSync('pharma123', 10), name: 'Pharmacist Ravi Kumar', role: 'PHARMACIST', facility_id: facilityIds[0] },
    { username: 'lab', password_hash: bcrypt.hashSync('lab123', 10), name: 'Tech. Meena Gupta', role: 'LAB_TECHNICIAN', facility_id: facilityIds[0] },
    // Additional facility staff
    { username: 'officer2', password_hash: passwordHash, name: 'Dr. Deepak Joshi', role: 'MEDICAL_OFFICER', facility_id: facilityIds[2] },
    { username: 'officer3', password_hash: passwordHash, name: 'Dr. Anjali Misra', role: 'MEDICAL_OFFICER', facility_id: facilityIds[5] },
  ];

  const userInsert = db.prepare(`
    INSERT INTO users (username, password_hash, name, role, facility_id)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const u of usersData) {
    userInsert.run(u.username, u.password_hash, u.name, u.role, u.facility_id ?? null);
  }

  // ============================================================
  // MEDICINES (realistic UP Government Essential Medicines List items)
  // ============================================================
  const medicineTemplates = [
    { name: 'Paracetamol 500mg', unit: 'tablets', category: 'Analgesic', reorder_threshold: 500 },
    { name: 'Amoxicillin 250mg', unit: 'capsules', category: 'Antibiotic', reorder_threshold: 200 },
    { name: 'ORS Sachets', unit: 'sachets', category: 'Rehydration', reorder_threshold: 300 },
    { name: 'Metformin 500mg', unit: 'tablets', category: 'Antidiabetic', reorder_threshold: 200 },
    { name: 'Amlodipine 5mg', unit: 'tablets', category: 'Antihypertensive', reorder_threshold: 150 },
    { name: 'Iron + Folic Acid', unit: 'tablets', category: 'Nutritional', reorder_threshold: 400 },
    { name: 'Cotrimoxazole 480mg', unit: 'tablets', category: 'Antibiotic', reorder_threshold: 100 },
    { name: 'Antacid Suspension', unit: 'bottles', category: 'Gastrointestinal', reorder_threshold: 50 },
    { name: 'Ciprofloxacin 500mg', unit: 'tablets', category: 'Antibiotic', reorder_threshold: 100 },
    { name: 'Dextrose 5% IV', unit: 'bags', category: 'IV Fluid', reorder_threshold: 30 },
    { name: 'Insulin Regular', unit: 'vials', category: 'Antidiabetic', reorder_threshold: 20 },
    { name: 'Ringer Lactate IV', unit: 'bags', category: 'IV Fluid', reorder_threshold: 30 },
    { name: 'Metronidazole 400mg', unit: 'tablets', category: 'Antiprotozoal', reorder_threshold: 150 },
    { name: 'Salbutamol Inhaler', unit: 'inhalers', category: 'Respiratory', reorder_threshold: 20 },
    { name: 'Cetirizine 10mg', unit: 'tablets', category: 'Antihistamine', reorder_threshold: 200 },
  ];

  const medicineInsert = db.prepare(`
    INSERT INTO medicines (facility_id, name, unit, current_stock, reorder_threshold, batch_number, expiry_date, received_date, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const today = new Date();
  const addDays = (d: Date, days: number) => {
    const r = new Date(d); r.setDate(r.getDate() + days); return r.toISOString().split('T')[0];
  };

  for (const fid of facilityIds) {
    for (let i = 0; i < medicineTemplates.length; i++) {
      const t = medicineTemplates[i];
      // Intentionally create some low-stock and near-expiry scenarios
      let stock = Math.floor(Math.random() * 800) + 100;
      let expiryDays = 90 + Math.floor(Math.random() * 270);

      if (i === 0 && fid === facilityIds[5]) stock = 30; // PHC Kashi - low Paracetamol
      if (i === 1 && fid === facilityIds[6]) stock = 15; // PHC Sarnath - critical Amoxicillin
      if (i === 4 && fid === facilityIds[2]) { stock = 45; expiryDays = 5; } // CHC Ramnagar - near expiry
      if (i === 10 && fid === facilityIds[3]) stock = 12; // insulin low

      medicineInsert.run(
        fid,
        t.name,
        t.unit,
        stock,
        t.reorder_threshold,
        `BATCH-${fid}-${i}-2024`,
        addDays(today, expiryDays),
        addDays(today, -30),
        t.category
      );
    }
  }

  // ============================================================
  // BEDS
  // ============================================================
  const bedInsert = db.prepare(`
    INSERT INTO beds (facility_id, bed_number, ward_type, status, patient_id, admitted_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const bedConfig = [
    { facilityIdx: 0, wards: [{ type: 'General', count: 80 }, { type: 'ICU', count: 20 }, { type: 'Emergency', count: 15 }, { type: 'Maternity', count: 20 }, { type: 'Pediatric', count: 15 }] },
    { facilityIdx: 1, wards: [{ type: 'General', count: 60 }, { type: 'ICU', count: 10 }, { type: 'Emergency', count: 10 }, { type: 'Maternity', count: 10 }] },
    { facilityIdx: 2, wards: [{ type: 'General', count: 20 }, { type: 'Emergency', count: 5 }, { type: 'Maternity', count: 5 }] },
    { facilityIdx: 3, wards: [{ type: 'General', count: 20 }, { type: 'Emergency', count: 5 }, { type: 'Maternity', count: 5 }] },
    { facilityIdx: 4, wards: [{ type: 'General', count: 15 }, { type: 'Emergency', count: 5 }] },
    { facilityIdx: 5, wards: [{ type: 'General', count: 8 }] },
    { facilityIdx: 6, wards: [{ type: 'General', count: 8 }] },
    { facilityIdx: 7, wards: [{ type: 'General', count: 8 }] },
  ];

  const occupancyRates: Record<string, number> = { 'General': 0.65, 'ICU': 0.85, 'Emergency': 0.70, 'Maternity': 0.55, 'Pediatric': 0.60 };

  for (const fc of bedConfig) {
    const fid = facilityIds[fc.facilityIdx];
    for (const ward of fc.wards) {
      for (let b = 1; b <= ward.count; b++) {
        const rate = occupancyRates[ward.type] || 0.5;
        const isOccupied = Math.random() < rate;
        bedInsert.run(
          fid,
          `${ward.type[0]}${b.toString().padStart(3, '0')}`,
          ward.type,
          isOccupied ? 'Occupied' : 'Available',
          isOccupied ? `PAT${fid}${b}` : null,
          isOccupied ? addDays(today, -Math.floor(Math.random() * 5)) : null
        );
      }
    }
  }

  // ============================================================
  // DOCTORS
  // ============================================================
  const doctorData = [
    { facilityIdx: 0, doctors: [
      { name: 'Dr. Sunita Rai', specialty: 'General Medicine' },
      { name: 'Dr. Kiran Patel', specialty: 'Surgery' },
      { name: 'Dr. Manoj Tiwari', specialty: 'Pediatrics' },
      { name: 'Dr. Leela Devi', specialty: 'Gynecology' },
      { name: 'Dr. Rahul Gupta', specialty: 'Orthopedics' },
    ]},
    { facilityIdx: 1, doctors: [
      { name: 'Dr. Vijay Kumar', specialty: 'General Medicine' },
      { name: 'Dr. Anita Srivastava', specialty: 'Radiology' },
    ]},
    { facilityIdx: 2, doctors: [
      { name: 'Dr. Prakash Yadav', specialty: 'General Medicine' },
    ]},
    { facilityIdx: 3, doctors: [
      { name: 'Dr. Savita Mishra', specialty: 'General Medicine' },
    ]},
    { facilityIdx: 4, doctors: [
      { name: 'Dr. Arun Shukla', specialty: 'General Medicine' },
    ]},
    { facilityIdx: 5, doctors: [
      { name: 'Dr. Uma Pandey', specialty: 'General Medicine' },
    ]},
    { facilityIdx: 6, doctors: [
      { name: 'Dr. Prem Narayan', specialty: 'General Medicine' },
    ]},
    { facilityIdx: 7, doctors: [
      { name: 'Dr. Geeta Sharma', specialty: 'General Medicine' },
    ]},
  ];

  const doctorInsert = db.prepare('INSERT INTO doctors (facility_id, name, specialty) VALUES (?, ?, ?)');
  const attendanceInsert = db.prepare(`
    INSERT INTO attendance_records (doctor_id, facility_id, date, status, shift)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const fd of doctorData) {
    const fid = facilityIds[fd.facilityIdx];
    for (const d of fd.doctors) {
      const result = doctorInsert.run(fid, d.name, d.specialty);
      const docId = result.lastInsertRowid as number;
      // Attendance for last 7 days
      for (let day = 0; day < 7; day++) {
        const date = addDays(today, -day);
        const status = Math.random() < 0.85 ? 'Present' : (Math.random() < 0.5 ? 'Absent' : 'OnLeave');
        attendanceInsert.run(docId, fid, date, status, 'Morning');
      }
    }
  }

  // ============================================================
  // PATIENT VISITS (last 30 days)
  // ============================================================
  const visitInsert = db.prepare(`
    INSERT INTO patient_visits (facility_id, visit_date, visit_type, department, wait_start, wait_end, age_group, gender, disease_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const departments = ['General OPD', 'Surgery', 'Gynecology', 'Pediatrics', 'Emergency', 'ENT', 'Ophthalmology'];
  const ageGroups = ['Child', 'Adult', 'Senior'];
  const genders = ['M', 'F'];
  const diseaseCodes = ['J11', 'A09', 'B50', 'E11', 'I10', 'K29', 'J18', null, null, null, null]; // flu, diarrhea, malaria, diabetes, hypertension...

  const visitInsert2 = db.prepare(`
    INSERT INTO patient_visits (facility_id, visit_date, visit_type, department, wait_start, wait_end, age_group, gender, disease_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const fid of facilityIds) {
    const facilityType = facilitiesData[facilityIds.indexOf(fid)].type;
    const baseVisits = facilityType === 'District Hospital' ? 120 : facilityType === 'CHC' ? 60 : 25;

    for (let day = 0; day < 30; day++) {
      const date = addDays(today, -day);
      const visitCount = Math.floor(baseVisits * (0.7 + Math.random() * 0.6));

      for (let v = 0; v < visitCount; v++) {
        const waitMins = Math.floor(Math.random() * 60) + 10;
        const waitStart = `${date}T${String(8 + Math.floor(Math.random() * 8)).padStart(2,'0')}:00:00`;
        const waitEnd = `${date}T${String(8 + Math.floor(Math.random() * 8)).padStart(2,'0')}:${String(waitMins).padStart(2,'0')}:00`;
        visitInsert2.run(
          fid,
          date,
          Math.random() < 0.8 ? 'OP' : 'IP',
          departments[Math.floor(Math.random() * departments.length)],
          waitStart,
          waitEnd,
          ageGroups[Math.floor(Math.random() * ageGroups.length)],
          genders[Math.floor(Math.random() * genders.length)],
          diseaseCodes[Math.floor(Math.random() * diseaseCodes.length)]
        );
      }
    }
  }

  // ============================================================
  // LABORATORY - Tests, Equipment, Reagents
  // ============================================================
  const testTemplates = ['CBC', 'Blood Sugar (Fasting)', 'Blood Sugar (PP)', 'HbA1c', 'Malaria Antigen', 'Typhoid (Widal)', 'Urine Routine', 'Liver Function Test', 'Kidney Function Test', 'X-Ray Chest', 'ECG', 'Rapid HIV Test'];
  const equipmentTemplates = [
    { name: 'Hematology Analyzer', type: 'Diagnostic' },
    { name: 'Biochemistry Analyzer', type: 'Diagnostic' },
    { name: 'ECG Machine', type: 'Monitoring' },
    { name: 'X-Ray Machine', type: 'Imaging' },
    { name: 'Centrifuge', type: 'Diagnostic' },
    { name: 'Autoclave', type: 'Sterilization' },
  ];

  const testInsert = db.prepare('INSERT INTO lab_tests (facility_id, name, category, available) VALUES (?, ?, ?, ?)');
  const equipInsert = db.prepare('INSERT INTO equipment (facility_id, name, equipment_type, status, last_serviced, next_service) VALUES (?, ?, ?, ?, ?, ?)');
  const reagentInsert = db.prepare('INSERT INTO reagents (facility_id, name, stock_level, unit, reorder_threshold, expiry_date) VALUES (?, ?, ?, ?, ?, ?)');

  for (const fid of facilityIds) {
    for (const test of testTemplates) {
      testInsert.run(fid, test, 'Pathology', Math.random() < 0.9 ? 1 : 0);
    }

    let eqIdx = 0;
    for (const eq of equipmentTemplates) {
      let status = 'Operational';
      if (eqIdx === 0 && fid === facilityIds[4]) status = 'Down'; // CHC Pindra - analyzer down
      if (eqIdx === 3 && fid === facilityIds[6]) status = 'Maintenance'; // PHC Sarnath x-ray in maintenance
      equipInsert.run(fid, eq.name, eq.type, status, addDays(today, -60), addDays(today, 120));
      eqIdx++;
    }

    const reagentNames = ['EDTA Tubes', 'Blood Glucose Strips', 'Malaria RDT Kits', 'Urine Dipsticks', 'HIV RDT Kits'];
    for (const r of reagentNames) {
      const stock = Math.floor(Math.random() * 80) + 5;
      reagentInsert.run(fid, r, stock, 'units', 15, addDays(today, 60 + Math.floor(Math.random() * 180)));
    }
  }

  // ============================================================
  // ALERTS (initial set)
  // ============================================================
  const alertInsert = db.prepare(`
    INSERT INTO alerts (alert_type, severity, title, message, facility_id, target_role, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  alertInsert.run('LowStock', 'Critical', 'Critical: Amoxicillin Nearly Depleted', 'PHC Sarnath has only 15 Amoxicillin 250mg caps remaining (threshold: 200). Immediate resupply required.', facilityIds[6], 'PHARMACIST', 'Active');
  alertInsert.run('LowStock', 'Warning', 'Low Stock: Paracetamol', 'PHC Kashi Vidyapeeth has 30 Paracetamol 500mg tablets (threshold: 500).', facilityIds[5], 'PHARMACIST', 'Active');
  alertInsert.run('Expiry', 'Warning', 'Near-Expiry: Amlodipine 5mg', 'CHC Ramnagar batch BATCH-3-4-2024 expires in 5 days.', facilityIds[2], 'PHARMACIST', 'Active');
  alertInsert.run('MachineFail', 'Critical', 'Equipment Down: Hematology Analyzer', 'CHC Pindra Hematology Analyzer is non-operational. Lab testing capacity severely impacted.', facilityIds[4], 'LAB_TECHNICIAN', 'Active');
  alertInsert.run('LowStock', 'Warning', 'Low Stock: Insulin Regular', 'CHC Mirzapur Road has 12 Insulin Regular vials (threshold: 20).', facilityIds[3], 'PHARMACIST', 'Active');

  // ============================================================
  // ACTION CARDS (pre-seeded AI recommendations)
  // ============================================================
  const actionInsert = db.prepare(`
    INSERT INTO action_cards (action_type, severity, title, description, explanation, source_facility_id, target_facility_id, payload, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  actionInsert.run(
    'MedicineTransfer', 'Critical',
    'Transfer Amoxicillin: DH Varanasi → PHC Sarnath',
    'AI recommends transferring 200 units of Amoxicillin 250mg from District Hospital Varanasi (surplus: 634 units) to PHC Sarnath (critical: 15 units remaining).',
    'PHC Sarnath usage rate is 4× above 30-day average; stock will be zero in ~3 days without resupply.',
    facilityIds[0], facilityIds[6],
    JSON.stringify({ medicine: 'Amoxicillin 250mg', quantity: 200, unit: 'capsules' }),
    'Pending'
  );

  actionInsert.run(
    'MedicineTransfer', 'Warning',
    'Transfer Paracetamol: DH Chandauli → PHC Kashi Vidyapeeth',
    'Redistribute 1000 tablets of Paracetamol 500mg from District Hospital Chandauli (surplus) to PHC Kashi Vidyapeeth (low: 30 units).',
    'District Hospital Chandauli has 1,200 units (2.4× reorder threshold). PHC Kashi is at 6% of reorder threshold.',
    facilityIds[1], facilityIds[5],
    JSON.stringify({ medicine: 'Paracetamol 500mg', quantity: 1000, unit: 'tablets' }),
    'Pending'
  );

  actionInsert.run(
    'DoctorAllocation', 'Warning',
    'Redeploy Doctor: CHC Ramnagar → PHC Bhadohi (Weekend)',
    'Footfall at PHC Bhadohi is 42% above average this week. CHC Ramnagar has 2 doctors on scheduled leave. Recommend temporary allocation of 1 General Medicine doctor.',
    'PHC Bhadohi average wait time increased from 18min to 34min over last 3 days, indicating understaffing.',
    facilityIds[2], facilityIds[7],
    JSON.stringify({ specialty: 'General Medicine', duration: '3 days' }),
    'Pending'
  );

  // ============================================================
  // DAILY SNAPSHOTS (last 7 days)
  // ============================================================
  const snapshotInsert = db.prepare(`
    INSERT INTO daily_snapshots (facility_id, snapshot_date, total_beds, available_beds, icu_occupied, emergency_occupied, op_count, ip_count, medicines_low_stock, medicines_expiring_soon, doctors_present, doctors_absent, equipment_down)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const fid of facilityIds) {
    const fc = bedConfig[facilityIds.indexOf(fid)];
    const totalBeds = fc.wards.reduce((a, w) => a + w.count, 0);
    for (let day = 1; day <= 7; day++) {
      snapshotInsert.run(
        fid, addDays(today, -day),
        totalBeds,
        Math.floor(totalBeds * (0.2 + Math.random() * 0.3)),
        Math.floor(Math.random() * 5),
        Math.floor(Math.random() * 4),
        Math.floor(Math.random() * 100) + 20,
        Math.floor(Math.random() * 30) + 5,
        Math.floor(Math.random() * 3),
        Math.floor(Math.random() * 2),
        Math.floor(Math.random() * 3) + 1,
        Math.floor(Math.random() * 2),
        Math.floor(Math.random() * 2)
      );
    }
  }

  console.log('✅ Arogya Setu District: Database seeded successfully!');
  return { message: 'Seeded successfully', seeded: true };
}
