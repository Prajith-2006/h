import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import getDb from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { query, language } = await req.json();
    if (!query) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const db = getDb();
    const qLower = query.toLowerCase();

    let answer = '';
    let citation = '';

    // Simple NLP routing via phrase matching
    if (qLower.includes('icu') && qLower.includes('bed')) {
      // Find ICU bed metrics
      // Find facility name in query or use user's facility
      const facilities = db.prepare('SELECT id, name FROM facilities').all() as { id: number; name: string }[];
      let targetFacility = facilities.find(f => qLower.includes(f.name.toLowerCase()));

      if (!targetFacility && user.facilityId) {
        targetFacility = { id: user.facilityId, name: user.facilityName || 'your facility' };
      }

      if (targetFacility) {
        const stats = db.prepare(`
          SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) as available
          FROM beds
          WHERE facility_id = ? AND ward_type = 'ICU'
        `).get(targetFacility.id) as { total: number; available: number } | undefined;

        if (stats && stats.total > 0) {
          answer = `Currently, there are ${stats.available} ICU beds available out of a total of ${stats.total} at ${targetFacility.name}.`;
          citation = `Beds Registry at ${targetFacility.name}`;
        } else {
          answer = `There are no ICU beds configured at ${targetFacility.name}.`;
          citation = `Beds Registry at ${targetFacility.name}`;
        }
      } else {
        // District-wide
        const stats = db.prepare(`
          SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) as available
          FROM beds
          WHERE ward_type = 'ICU'
        `).get() as { total: number; available: number } | undefined;

        if (stats) {
          answer = `Across the entire district, there are ${stats.available} ICU beds available out of ${stats.total} total ICU beds.`;
          citation = 'District Database -> Beds Aggregation';
        }
      }
    } else if (qLower.includes('stock') || qLower.includes('medicine') || qLower.includes('tablet')) {
      // Stock query. Look for medicine name
      const medicines = db.prepare('SELECT DISTINCT name FROM medicines').all() as { name: string }[];
      const matchedMed = medicines.find(m => qLower.includes(m.name.toLowerCase()));

      const facilities = db.prepare('SELECT id, name FROM facilities').all() as { id: number; name: string }[];
      let targetFacility = facilities.find(f => qLower.includes(f.name.toLowerCase()));

      if (!targetFacility && user.facilityId) {
        targetFacility = { id: user.facilityId, name: user.facilityName || 'your facility' };
      }

      if (matchedMed) {
        if (targetFacility) {
          const medStock = db.prepare(`
            SELECT current_stock, unit, reorder_threshold
            FROM medicines
            WHERE facility_id = ? AND name = ?
          `).get(targetFacility.id, matchedMed.name) as { current_stock: number; unit: string; reorder_threshold: number } | undefined;

          if (medStock) {
            answer = `The current stock of ${matchedMed.name} at ${targetFacility.name} is ${medStock.current_stock} ${medStock.unit}. The reorder threshold is ${medStock.reorder_threshold}.`;
            citation = `Medicine Inventory at ${targetFacility.name}`;
          } else {
            answer = `${matchedMed.name} is not stocked at ${targetFacility.name}.`;
            citation = `Medicine Table at ${targetFacility.name}`;
          }
        } else {
          // District total
          const totalStock = db.prepare(`
            SELECT SUM(current_stock) as total, unit
            FROM medicines
            WHERE name = ?
            GROUP BY unit
          `).get(matchedMed.name) as { total: number; unit: string } | undefined;

          if (totalStock) {
            answer = `In total across the district, there are ${totalStock.total} ${totalStock.unit} of ${matchedMed.name} in stock currently.`;
            citation = 'District Ledger -> medicines';
          } else {
            answer = `Could not find a record of medicine "${matchedMed.name}" in the district.`;
            citation = 'District Ledger';
          }
        }
      } else {
        // Just generic stock question
        if (targetFacility) {
          const lowStockCount = db.prepare(`
            SELECT COUNT(*) as c FROM medicines
            WHERE facility_id = ? AND current_stock < reorder_threshold
          `).get(targetFacility.id) as { c: number } | undefined;

          answer = `Low-stock status at ${targetFacility.name}: There are currently ${lowStockCount?.c ?? 0} medicines running below their reorder thresholds.`;
          citation = `Medicine table at ${targetFacility.name}`;
        } else {
          const lowStockCount = db.prepare(`
            SELECT COUNT(*) as c FROM medicines
            WHERE current_stock < reorder_threshold
          `).get() as { c: number } | undefined;

          answer = `Across all facilities in the district, there are ${lowStockCount?.c ?? 0} medicine line-items currently running below their safety reorder thresholds.`;
          citation = 'District aggregation -> medicines';
        }
      }
    } else if (qLower.includes('doctor') || qLower.includes('present') || qLower.includes('absent')) {
      // Doctor attendance check
      const facilities = db.prepare('SELECT id, name FROM facilities').all() as { id: number; name: string }[];
      let targetFacility = facilities.find(f => qLower.includes(f.name.toLowerCase()));

      if (!targetFacility && user.facilityId) {
        targetFacility = { id: user.facilityId, name: user.facilityName || 'your facility' };
      }

      const todayStr = new Date().toISOString().split('T')[0];

      if (targetFacility) {
        const stats = db.prepare(`
          SELECT 
            SUM(CASE WHEN ar.status = 'Present' THEN 1 ELSE 0 END) as present,
            SUM(CASE WHEN ar.status = 'Absent' THEN 1 ELSE 0 END) as absent,
            SUM(CASE WHEN ar.status = 'OnLeave' THEN 1 ELSE 0 END) as on_leave,
            COUNT(DISTINCT d.id) as total
          FROM doctors d
          LEFT JOIN attendance_records ar ON d.id = ar.doctor_id AND ar.date = ?
          WHERE d.facility_id = ?
        `).get(todayStr, targetFacility.id) as { present: number; absent: number; on_leave: number; total: number } | undefined;

        if (stats) {
          answer = `${targetFacility.name} doctor attendance today: ${stats.present || 0} present, ${stats.absent || 0} absent, ${stats.on_leave || 0} on leave out of ${stats.total || 0} doctors.`;
          citation = `Attendance Records at ${targetFacility.name}`;
        }
      } else {
        const stats = db.prepare(`
          SELECT 
            SUM(CASE WHEN ar.status = 'Present' THEN 1 ELSE 0 END) as present,
            SUM(CASE WHEN ar.status = 'Absent' THEN 1 ELSE 0 END) as absent
          FROM attendance_records ar
          WHERE ar.date = ?
        `).get(todayStr) as { present: number; absent: number } | undefined;

        answer = `Today's total district doctor attendance: ${stats?.present || 0} present, ${stats?.absent || 0} absent across the entire district scope.`;
        citation = 'District attendance registry';
      }
    } else {
      // Fallback
      answer = 'Greetings. I can answer queries about medicine stock (e.g. "paracetamol stock at DH Varanasi"), ICU bed availability ("ICU beds at PHC Sarnath"), and doctor attendance. Please rephrase your query.';
      citation = 'System NLP Rules';
    }

    // Multilingual simple translations for answers (mock)
    if (language && language !== 'en') {
      const prefixes: Record<string, string> = {
        hi: '[हिंदी में अनुवादित]: ',
        te: '[తెలుగులో అనువదించబడింది]: ',
        ta: '[தமிழில் மொழிபெயர்க்கப்பட்டுள்ளது]: ',
        kn: '[ಕನ್ನಡದಲ್ಲಿ ಅನುವಾದಿಸಲಾಗಿದೆ]: ',
        ml: '[മലയാളത്തിൽ വിവർത്തനം ചെയ്തത്]: '
      };
      answer = (prefixes[language] || '') + answer;
    }

    return NextResponse.json({ answer, citation });
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
export const dynamic = 'force-dynamic';
