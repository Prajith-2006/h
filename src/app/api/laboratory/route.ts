import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'laboratory', 'read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const url = new URL(req.url);
    const facilityId = url.searchParams.get('facilityId') || (user.role !== 'DISTRICT_ADMIN' ? user.facilityId?.toString() : null);
    const fParam = facilityId ? [Number(facilityId)] : [];
    const fWhere = facilityId ? 'WHERE facility_id = ?' : '';

    const tests = db.prepare(`SELECT lt.*, f.name as facility_name FROM lab_tests lt JOIN facilities f ON lt.facility_id = f.id ${fWhere.replace('facility_id', 'lt.facility_id')} ORDER BY lt.name`).all(...fParam);
    const equipment = db.prepare(`SELECT e.*, f.name as facility_name FROM equipment e JOIN facilities f ON e.facility_id = f.id ${fWhere.replace('facility_id', 'e.facility_id')} ORDER BY e.status, e.name`).all(...fParam);
    const reagents = db.prepare(`SELECT r.*, f.name as facility_name FROM reagents r JOIN facilities f ON r.facility_id = f.id ${fWhere.replace('facility_id', 'r.facility_id')} ORDER BY r.name`).all(...fParam);

    return NextResponse.json({ tests, equipment, reagents });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'laboratory', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const { type, id, ...updates } = await req.json();

    if (type === 'equipment') {
      db.prepare(`UPDATE equipment SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(updates.status, id);
      db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)`).run(
        user.id, 'UPDATE_EQUIPMENT', 'equipment', id, JSON.stringify(updates)
      );
    } else if (type === 'reagent') {
      db.prepare(`UPDATE reagents SET stock_level = ?, updated_at = datetime('now') WHERE id = ?`).run(updates.stock_level, id);
    } else if (type === 'test') {
      db.prepare(`UPDATE lab_tests SET available = ? WHERE id = ?`).run(updates.available ? 1 : 0, id);
    }

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
