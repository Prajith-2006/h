// Central Database Layer — Arogya Setu District
// Uses SQLite (better-sqlite3) for zero-setup local persistence.
// All modules query through this layer exclusively (never direct DB access from UI).

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'arogya_setu.db');

// Ensure data directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
  }
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    -- ============================================================
    -- FACILITIES
    -- ============================================================
    CREATE TABLE IF NOT EXISTS facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('District Hospital','CHC','PHC')),
      district TEXT NOT NULL DEFAULT 'Varanasi',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      contact TEXT,
      beds_total INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- USERS & AUTH
    -- ============================================================
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('DISTRICT_ADMIN','MEDICAL_OFFICER','DOCTOR','NURSE','PHARMACIST','LAB_TECHNICIAN')),
      facility_id INTEGER REFERENCES facilities(id),
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- 2A: MEDICINE INVENTORY
    -- ============================================================
    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'tablets',
      current_stock INTEGER NOT NULL DEFAULT 0,
      reorder_threshold INTEGER NOT NULL DEFAULT 50,
      batch_number TEXT,
      expiry_date TEXT,
      received_date TEXT DEFAULT (date('now')),
      category TEXT DEFAULT 'General',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medicine_usage_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicine_id INTEGER NOT NULL REFERENCES medicines(id),
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      quantity_change INTEGER NOT NULL,
      reason TEXT DEFAULT 'Dispensed',
      user_id INTEGER REFERENCES users(id),
      timestamp TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- 2B: PATIENT FOOTFALL
    -- ============================================================
    CREATE TABLE IF NOT EXISTS patient_visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      visit_date TEXT NOT NULL DEFAULT (date('now')),
      visit_type TEXT NOT NULL CHECK(visit_type IN ('OP','IP')),
      department TEXT NOT NULL,
      wait_start TEXT,
      wait_end TEXT,
      age_group TEXT DEFAULT 'Adult',
      gender TEXT DEFAULT 'Unknown',
      disease_code TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- 2C: BED MANAGEMENT
    -- ============================================================
    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      bed_number TEXT NOT NULL,
      ward_type TEXT NOT NULL CHECK(ward_type IN ('General','ICU','Emergency','Maternity','Pediatric')),
      status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available','Occupied','Reserved','Maintenance')),
      patient_id TEXT,
      admitted_at TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- 2D: DOCTOR ATTENDANCE
    -- ============================================================
    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      user_id INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      contact TEXT,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id),
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      date TEXT NOT NULL DEFAULT (date('now')),
      status TEXT NOT NULL CHECK(status IN ('Present','Absent','OnLeave','WFH')),
      shift TEXT NOT NULL DEFAULT 'Morning' CHECK(shift IN ('Morning','Evening','Night')),
      recorded_by INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id),
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      reason TEXT,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Rejected')),
      reviewed_by INTEGER REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- 2E: LABORATORY SERVICES
    -- ============================================================
    CREATE TABLE IF NOT EXISTS lab_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      name TEXT NOT NULL,
      category TEXT DEFAULT 'Pathology',
      available INTEGER DEFAULT 1,
      turnaround_hours INTEGER DEFAULT 24
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      name TEXT NOT NULL,
      equipment_type TEXT DEFAULT 'Diagnostic',
      status TEXT NOT NULL DEFAULT 'Operational' CHECK(status IN ('Operational','Down','Maintenance','Retired')),
      last_serviced TEXT,
      next_service TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reagents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      name TEXT NOT NULL,
      stock_level INTEGER DEFAULT 0,
      unit TEXT DEFAULT 'units',
      reorder_threshold INTEGER DEFAULT 10,
      expiry_date TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- PHASE 5: DECISION ENGINE — ACTIONS & AUDIT LOG
    -- ============================================================
    CREATE TABLE IF NOT EXISTS action_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'Warning' CHECK(severity IN ('Info','Warning','Critical')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      explanation TEXT NOT NULL,
      source_facility_id INTEGER REFERENCES facilities(id),
      target_facility_id INTEGER REFERENCES facilities(id),
      payload TEXT, -- JSON blob with action details
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Modified','Dismissed')),
      created_at TEXT DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by INTEGER REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      timestamp TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- PHASE 6: ALERTS
    -- ============================================================
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_type TEXT NOT NULL CHECK(alert_type IN ('LowStock','MachineFail','DoctorAbsent','Expiry','BedFull','HighFootfall','Disease','Emergency')),
      severity TEXT NOT NULL CHECK(severity IN ('Info','Warning','Critical')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      facility_id INTEGER REFERENCES facilities(id),
      target_role TEXT,
      status TEXT DEFAULT 'Active' CHECK(status IN ('Active','Acknowledged','Dismissed')),
      acknowledged_by INTEGER REFERENCES users(id),
      acknowledged_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sms_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id INTEGER REFERENCES alerts(id),
      recipient_role TEXT,
      recipient_name TEXT,
      message TEXT NOT NULL,
      status TEXT DEFAULT 'Sent',
      sent_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- PHASE 3: HISTORICAL ARCHIVE
    -- ============================================================
    CREATE TABLE IF NOT EXISTS daily_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id),
      snapshot_date TEXT NOT NULL,
      total_beds INTEGER,
      available_beds INTEGER,
      icu_occupied INTEGER,
      emergency_occupied INTEGER,
      op_count INTEGER,
      ip_count INTEGER,
      medicines_low_stock INTEGER,
      medicines_expiring_soon INTEGER,
      doctors_present INTEGER,
      doctors_absent INTEGER,
      equipment_down INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- ============================================================
    -- INDEXES for performance
    -- ============================================================
    CREATE INDEX IF NOT EXISTS idx_medicines_facility ON medicines(facility_id);
    CREATE INDEX IF NOT EXISTS idx_medicines_expiry ON medicines(expiry_date);
    CREATE INDEX IF NOT EXISTS idx_beds_facility ON beds(facility_id, ward_type, status);
    CREATE INDEX IF NOT EXISTS idx_visits_facility_date ON patient_visits(facility_id, visit_date);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date, facility_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status, severity);
    CREATE INDEX IF NOT EXISTS idx_action_cards_status ON action_cards(status);
    CREATE INDEX IF NOT EXISTS idx_snapshots_facility_date ON daily_snapshots(facility_id, snapshot_date);
  `);
}

export default getDb;
