import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'patients', 'read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const url = new URL(req.url);
    const facilityId = url.searchParams.get('facilityId') || (user.role !== 'DISTRICT_ADMIN' ? user.facilityId?.toString() : null);
    const date = url.searchParams.get('date') || new Date().toISOString().split('T')[0];
    const period = url.searchParams.get('period') || 'day'; // day | week | month

    const days = period === 'week' ? 7 : period === 'month' ? 30 : 1;
    const sinceDate = new Date(Date.now() - (days - 1) * 86400000).toISOString().split('T')[0];

    let fWhere = facilityId ? 'AND pv.facility_id = ?' : '';
    const fParam = facilityId ? [Number(facilityId)] : [];

    // Daily counts
    const daily = db.prepare(`
      SELECT visit_date, COUNT(*) as total,
        SUM(CASE WHEN visit_type='OP' THEN 1 ELSE 0 END) as op,
        SUM(CASE WHEN visit_type='IP' THEN 1 ELSE 0 END) as ip
      FROM patient_visits pv
      WHERE visit_date >= ? ${fWhere}
      GROUP BY visit_date ORDER BY visit_date DESC
    `).all(sinceDate, ...fParam);

    // By department
    const byDept = db.prepare(`
      SELECT department, COUNT(*) as count,
        AVG((julianday(wait_end) - julianday(wait_start)) * 1440) as avg_wait_mins
      FROM patient_visits pv
      WHERE visit_date >= ? AND wait_end IS NOT NULL ${fWhere}
      GROUP BY department ORDER BY count DESC
    `).all(sinceDate, ...fParam);

    // Hourly heatmap (today)
    const hourly = db.prepare(`
      SELECT 
        strftime('%H', wait_start) as hour,
        COUNT(*) as count
      FROM patient_visits pv
      WHERE visit_date = ? ${fWhere}
      GROUP BY hour ORDER BY hour
    `).all(date, ...fParam);

    // Today's totals
    const today = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN visit_type='OP' THEN 1 ELSE 0 END) as op,
        SUM(CASE WHEN visit_type='IP' THEN 1 ELSE 0 END) as ip,
        AVG((julianday(wait_end) - julianday(wait_start)) * 1440) as avg_wait_mins
      FROM patient_visits pv
      WHERE visit_date = ? ${fWhere}
    `).get(date, ...fParam);

    return NextResponse.json({ daily, byDept, hourly, today });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'patients', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const body = await req.json();
    const { facility_id, visit_type, department, age_group, gender, disease_code } = body;
    const now = new Date().toISOString();
    const date = now.split('T')[0];

    const result = db.prepare(`
      INSERT INTO patient_visits (facility_id, visit_date, visit_type, department, wait_start, age_group, gender, disease_code)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(facility_id, date, visit_type, department, now, age_group || 'Adult', gender || 'Unknown', disease_code || null);

    return NextResponse.json({ id: result.lastInsertRowid });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
