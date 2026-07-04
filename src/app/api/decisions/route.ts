import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'decisions', 'read')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDb();
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || 'Pending';

    const actions = db.prepare(`
      SELECT ac.*,
             sf.name as source_facility_name,
             tf.name as target_facility_name
      FROM action_cards ac
      LEFT JOIN facilities sf ON ac.source_facility_id = sf.id
      LEFT JOIN facilities tf ON ac.target_facility_id = tf.id
      WHERE ac.status = ?
      ORDER BY ac.created_at DESC
    `).all(status);

    return NextResponse.json({ actions });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'decisions', 'write')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDb();
    const { actionId, actionStatus, payloadUpdates } = await req.json();

    const action = db.prepare('SELECT * FROM action_cards WHERE id = ?').get(actionId) as Record<string, unknown> | undefined;
    if (!action) {
      return NextResponse.json({ error: 'Action card not found' }, { status: 404 });
    }

    if (actionStatus === 'Approved') {
      // Execute the decision payload
      const payload = JSON.parse(action.payload as string);

      if (action.action_type === 'MedicineTransfer') {
        const sourceMed = db.prepare('SELECT * FROM medicines WHERE facility_id = ? AND name = ?').get(action.source_facility_id, payload.medicine) as Record<string, unknown> | undefined;
        let targetMed = db.prepare('SELECT * FROM medicines WHERE facility_id = ? AND name = ?').get(action.target_facility_id, payload.medicine) as Record<string, unknown> | undefined;

        if (!sourceMed) {
          return NextResponse.json({ error: 'Source medicine not found' }, { status: 400 });
        }

        const qty = payloadUpdates?.quantity || payload.quantity;

        if ((sourceMed.current_stock as number) < qty) {
          return NextResponse.json({ error: 'Insufficient source stock' }, { status: 400 });
        }

        // Decrement source
        db.prepare('UPDATE medicines SET current_stock = current_stock - ?, updated_at = datetime(\'now\') WHERE id = ?').run(qty, sourceMed.id);

        // Increment target (insert if not present)
        if (targetMed) {
          db.prepare('UPDATE medicines SET current_stock = current_stock + ?, updated_at = datetime(\'now\') WHERE id = ?').run(qty, targetMed.id);
        } else {
          db.prepare(`
            INSERT INTO medicines (facility_id, name, unit, current_stock, reorder_threshold, category, batch_number, expiry_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(action.target_facility_id, payload.medicine, payload.unit || 'units', qty, sourceMed.reorder_threshold, sourceMed.category, sourceMed.batch_number, sourceMed.expiry_date);
          targetMed = db.prepare('SELECT * FROM medicines WHERE facility_id = ? AND name = ?').get(action.target_facility_id, payload.medicine) as Record<string, unknown>;
        }

        // Log logs
        db.prepare(`
          INSERT INTO medicine_usage_log (medicine_id, facility_id, quantity_change, reason, user_id)
          VALUES (?, ?, ?, ?, ?)
        `).run(sourceMed.id, action.source_facility_id, -qty, `Transfer to ${targetMed.facility_id}`, user.id);

        db.prepare(`
          INSERT INTO medicine_usage_log (medicine_id, facility_id, quantity_change, reason, user_id)
          VALUES (?, ?, ?, ?, ?)
        `).run(targetMed.id, action.target_facility_id, qty, `Transfer from ${sourceMed.facility_id}`, user.id);
      }

      if (action.action_type === 'DoctorAllocation') {
        const qtyDays = payloadUpdates?.duration || payload.duration;
        // In real system: shifts are scheduled. Here, we update the audit log on approval.
      }
    }

    // Update status
    db.prepare(`
      UPDATE action_cards
      SET status = ?, reviewed_at = datetime('now'), reviewed_by = ?
      WHERE id = ?
    `).run(actionStatus, user.id, actionId);

    // Audit log
    db.prepare(`
      INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
      VALUES (?, ?, ?, ?, ?)
    `).run(user.id, `RESOLVE_ACTION_${actionStatus.toUpperCase()}`, 'action_card', actionId, JSON.stringify({ actionStatus, payloadUpdates }));

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
