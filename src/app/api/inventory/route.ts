import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'inventory', 'read')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const url = new URL(req.url);
    const facilityId = url.searchParams.get('facilityId') || (user.role !== 'DISTRICT_ADMIN' ? user.facilityId?.toString() : null);
    const search = url.searchParams.get('search') || '';
    const category = url.searchParams.get('category') || '';
    const lowStock = url.searchParams.get('lowStock') === 'true';

    let query = `
      SELECT m.*, f.name as facility_name
      FROM medicines m
      JOIN facilities f ON m.facility_id = f.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (facilityId) { query += ' AND m.facility_id = ?'; params.push(Number(facilityId)); }
    if (search) { query += ' AND m.name LIKE ?'; params.push(`%${search}%`); }
    if (category) { query += ' AND m.category = ?'; params.push(category); }
    if (lowStock) { query += ' AND m.current_stock < m.reorder_threshold'; }

    query += ' ORDER BY m.name, f.name';

    const medicines = db.prepare(query).all(...params);
    const today = new Date().toISOString().split('T')[0];
    const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

    const enriched = (medicines as Record<string, unknown>[]).map(m => ({
      ...m,
      status: (m.current_stock as number) < (m.reorder_threshold as number) * 0.2 ? 'Critical'
            : (m.current_stock as number) < (m.reorder_threshold as number) ? 'Low'
            : 'OK',
      expiryStatus: (m.expiry_date as string) <= today ? 'Expired'
                  : (m.expiry_date as string) <= in30Days ? 'NearExpiry'
                  : 'OK',
    }));

    return NextResponse.json({ medicines: enriched });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'inventory', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const body = await req.json();
    const { facility_id, name, unit, current_stock, reorder_threshold, batch_number, expiry_date, category } = body;

    const result = db.prepare(`
      INSERT INTO medicines (facility_id, name, unit, current_stock, reorder_threshold, batch_number, expiry_date, category, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(facility_id, name, unit, current_stock, reorder_threshold, batch_number, expiry_date, category || 'General');

    db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)`).run(
      user.id, 'ADD_STOCK', 'medicine', result.lastInsertRowid,
      JSON.stringify({ name, quantity: current_stock, facility_id })
    );

    return NextResponse.json({ id: result.lastInsertRowid });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'inventory', 'write')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const db = getDb();
    const { id, current_stock, reason } = await req.json();

    const med = db.prepare('SELECT * FROM medicines WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!med) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const oldStock = med.current_stock as number;
    db.prepare(`UPDATE medicines SET current_stock = ?, updated_at = datetime('now') WHERE id = ?`).run(current_stock, id);

    db.prepare(`INSERT INTO medicine_usage_log (medicine_id, facility_id, quantity_change, reason, user_id) VALUES (?, ?, ?, ?, ?)`)
      .run(id, med.facility_id, current_stock - oldStock, reason || 'Update', user.id);

    db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)`).run(
      user.id, 'UPDATE_STOCK', 'medicine', id, JSON.stringify({ from: oldStock, to: current_stock, reason })
    );

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
