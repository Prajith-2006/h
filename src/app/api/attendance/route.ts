import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'attendance', 'read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const url = new URL(req.url);
    const facilityId = url.searchParams.get('facilityId') || (user.role !== 'DISTRICT_ADMIN' ? user.facilityId?.toString() : null);
    const date = url.searchParams.get('date') || new Date().toISOString().split('T')[0];

    let dWhere = facilityId ? 'AND d.facility_id = ?' : '';
    let aWhere = facilityId ? 'AND ar.facility_id = ?' : '';
    const fParam = facilityId ? [Number(facilityId)] : [];

    // Today's roster
    const roster = db.prepare(`
      SELECT 
        d.id, d.name, d.specialty, d.facility_id,
        f.name as facility_name,
        ar.status, ar.shift, ar.id as record_id
      FROM doctors d
      JOIN facilities f ON d.facility_id = f.id
      LEFT JOIN attendance_records ar ON ar.doctor_id = d.id AND ar.date = ?
      WHERE d.active = 1 ${dWhere}
      ORDER BY d.specialty, d.name
    `).all(date, ...fParam);

    // 7-day attendance summary
    const history = db.prepare(`
      SELECT 
        ar.date,
        COUNT(DISTINCT ar.doctor_id) as present,
        COUNT(DISTINCT d.id) as total
      FROM doctors d
      LEFT JOIN attendance_records ar ON ar.doctor_id = d.id AND ar.status = 'Present'
        AND ar.date >= date('now', '-6 days')
        AND ar.date <= ?
      WHERE d.active = 1 ${dWhere}
      GROUP BY ar.date
      ORDER BY ar.date
    `).all(date, ...fParam);

    // Leave requests pending
    const leaveRequests = db.prepare(`
      SELECT lr.*, d.name as doctor_name, d.specialty, f.name as facility_name
      FROM leave_requests lr
      JOIN doctors d ON lr.doctor_id = d.id
      JOIN facilities f ON lr.facility_id = f.id
      WHERE lr.status = 'Pending' ${aWhere.replace('ar.', 'lr.')}
      ORDER BY lr.created_at DESC
    `).all(...fParam);

    return NextResponse.json({ roster, history, leaveRequests });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'attendance', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const { action, ...body } = await req.json();

    if (action === 'mark') {
      const { doctor_id, facility_id, date, status, shift } = body;
      const existing = db.prepare('SELECT id FROM attendance_records WHERE doctor_id = ? AND date = ?').get(doctor_id, date);
      if (existing) {
        db.prepare(`UPDATE attendance_records SET status = ?, shift = ? WHERE doctor_id = ? AND date = ?`).run(status, shift, doctor_id, date);
      } else {
        db.prepare(`INSERT INTO attendance_records (doctor_id, facility_id, date, status, shift, recorded_by) VALUES (?, ?, ?, ?, ?, ?)`).run(
          doctor_id, facility_id, date, status, shift || 'Morning', user.id
        );
      }
      db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, details) VALUES (?, ?, ?, ?)`).run(
        user.id, 'MARK_ATTENDANCE', 'doctor', JSON.stringify({ doctor_id, date, status })
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'leave_review') {
      const { leave_id, status: leaveStatus } = body;
      db.prepare(`UPDATE leave_requests SET status = ?, reviewed_by = ? WHERE id = ?`).run(leaveStatus, user.id, leave_id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'leave_request') {
      const { doctor_id, facility_id, from_date, to_date, reason } = body;
      db.prepare(`INSERT INTO leave_requests (doctor_id, facility_id, from_date, to_date, reason) VALUES (?, ?, ?, ?, ?)`).run(
        doctor_id, facility_id, from_date, to_date, reason
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
