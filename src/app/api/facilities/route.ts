import { NextRequest, NextResponse } from 'next/server';
import getDb from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

export async function GET() {
  try {
    const db = getDb();
    // Autoseed on setup if needed
    const count = (db.prepare('SELECT COUNT(*) as c FROM facilities').get() as { c: number }).c;
    if (count === 0) {
      await seedDatabase();
    }
    const facilities = db.prepare('SELECT id, name, type, lat, lng, beds_total, contact FROM facilities ORDER BY name').all();
    return NextResponse.json({ facilities });
  } catch (err) {
    console.error('Error fetching facilities:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
export const dynamic = 'force-dynamic';
