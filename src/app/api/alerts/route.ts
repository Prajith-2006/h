import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import getDb from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'alerts', 'read')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDb();
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || 'Active';
    const isCount = url.searchParams.get('count') === 'true';

    // Role scoping: facility-level alerts routed to PHARMACIST/MEDICAL_OFFICER for their facility.
    // Distsct-level alerts routed to DISTRICT_ADMIN.
    let query = `
      SELECT a.*, f.name as facility_name
      FROM alerts a
      LEFT JOIN facilities f ON a.facility_id = f.id
      WHERE a.status = ?
    `;
    const params: (string | number)[] = [status];

    if (user.role !== 'DISTRICT_ADMIN' && user.facilityId) {
      query += ` AND (a.facility_id = ? OR a.target_role = ? OR a.target_role IS NULL)`;
      params.push(user.facilityId, user.role);
    }

    if (isCount) {
      const result = db.prepare(`SELECT COUNT(*) as c FROM (${query})`).get(...params) as { c: number } | undefined;
      return NextResponse.json({ count: result?.c ?? 0 });
    }

    query += ' ORDER BY CASE a.severity WHEN \'Critical\' THEN 1 WHEN \'Warning\' THEN 2 ELSE 3 END, a.created_at DESC';
    const alerts = db.prepare(query).all(...params);

    // Also load SMS logs for district admins
    let smsLogs: unknown[] = [];
    if (user.role === 'DISTRICT_ADMIN') {
      smsLogs = db.prepare(`
        SELECT sl.*, a.title as alert_title
        FROM sms_log sl
        JOIN alerts a ON sl.alert_id = a.id
        ORDER BY sl.sent_at DESC
        LIMIT 50
      `).all();
    }

    return NextResponse.json({ alerts, smsLogs });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'alerts', 'write')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = getDb();
    const { alertId, action } = await req.json(); // action = 'Acknowledge' | 'Dismiss'
    const alertStatus = action === 'Acknowledge' ? 'Acknowledged' : 'Dismissed';

    db.prepare(`
      UPDATE alerts
      SET status = ?, acknowledged_by = ?, acknowledged_at = datetime('now')
      WHERE id = ?
    `).run(alertStatus, user.id, alertId);

    // Audit log
    db.prepare(`
      INSERT INTO audit_log (user_id, action, entity_type, entity_id)
      VALUES (?, ?, 'alert', ?)
    `).run(user.id, `RESOLVE_ALERT_${alertStatus.toUpperCase()}`, alertId);

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// Trigger alert manually (for testing/validation)
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const db = getDb();
    const { alert_type, severity, title, message, facility_id, target_role } = await req.json();

    const result = db.prepare(`
      INSERT INTO alerts (alert_type, severity, title, message, facility_id, target_role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Active')
    `).run(alert_type, severity, title, message, facility_id || null, target_role || null);

    const alertId = result.lastInsertRowid;

    // Simulate SMS dispatch if severity is Critical
    if (severity === 'Critical') {
      const recipientRole = target_role || 'MEDICAL_OFFICER';
      const facilityName = facility_id
        ? ((db.prepare('SELECT name FROM facilities WHERE id = ?').get(facility_id) as { name: string })?.name || '')
        : 'District';

      const mockMessage = `[URGENT] Arogya Setu Alert: ${title}. ${message}`;
      const recipientName = `Officer at ${facilityName}`;

      db.prepare(`
        INSERT INTO sms_log (alert_id, recipient_role, recipient_name, message, status)
        VALUES (?, ?, ?, ?, 'Sent')
      `).run(alertId, recipientRole, recipientName, mockMessage);
    }

    return NextResponse.json({ id: alertId });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
