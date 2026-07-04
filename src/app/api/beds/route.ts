import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'beds', 'read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const url = new URL(req.url);
    const facilityId = url.searchParams.get('facilityId') || (user.role !== 'DISTRICT_ADMIN' ? user.facilityId?.toString() : null);
    const wardType = url.searchParams.get('wardType');

    let query = `SELECT b.*, f.name as facility_name FROM beds b JOIN facilities f ON b.facility_id = f.id WHERE 1=1`;
    const params: (string | number)[] = [];

    if (facilityId) { query += ' AND b.facility_id = ?'; params.push(Number(facilityId)); }
    if (wardType) { query += ' AND b.ward_type = ?'; params.push(wardType); }
    query += ' ORDER BY b.ward_type, b.bed_number';

    const beds = db.prepare(query).all(...params);

    // Aggregate stats per facility
    const statsQuery = `
      SELECT 
        f.id, f.name,
        COUNT(*) as total,
        SUM(CASE WHEN b.status = 'Available' THEN 1 ELSE 0 END) as available,
        SUM(CASE WHEN b.status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
        SUM(CASE WHEN b.ward_type = 'ICU' THEN 1 ELSE 0 END) as icu_total,
        SUM(CASE WHEN b.ward_type = 'ICU' AND b.status = 'Occupied' THEN 1 ELSE 0 END) as icu_occupied,
        SUM(CASE WHEN b.ward_type = 'Emergency' THEN 1 ELSE 0 END) as emergency_total,
        SUM(CASE WHEN b.ward_type = 'Emergency' AND b.status = 'Occupied' THEN 1 ELSE 0 END) as emergency_occupied
      FROM beds b
      JOIN facilities f ON b.facility_id = f.id
      ${facilityId ? 'WHERE b.facility_id = ?' : ''}
      GROUP BY f.id
    `;
    const stats = db.prepare(statsQuery).all(...(facilityId ? [Number(facilityId)] : []));

    return NextResponse.json({ beds, stats });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'beds', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const { id, status, patient_id } = await req.json();

    db.prepare(`
      UPDATE beds SET status = ?, patient_id = ?, admitted_at = CASE WHEN ? = 'Occupied' THEN datetime('now') ELSE NULL END, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, patient_id || null, status, id);

    db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)`).run(
      user.id, 'UPDATE_BED', 'bed', id, JSON.stringify({ status, patient_id })
    );

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
