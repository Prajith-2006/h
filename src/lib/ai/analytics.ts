// AI Analytics Engine — Arogya Setu District
// All sub-systems: Stock Prediction, Demand Forecast, Resource AI, Performance AI, Disease Detection
// Design: Each sub-system takes data from central DB and returns structured JSON + plain-language explanation.

import getDb from '../db';

export interface AIOutput {
  type: string;
  severity: 'Info' | 'Warning' | 'Critical';
  facilityId: number;
  facilityName: string;
  title: string;
  explanation: string;
  data: Record<string, unknown>;
}

// ============================================================
// 4A: STOCK PREDICTION
// ============================================================
export function runStockPrediction(): AIOutput[] {
  const db = getDb();
  const outputs: AIOutput[] = [];

  const medicines = db.prepare(`
    SELECT m.*, f.name as facility_name
    FROM medicines m
    JOIN facilities f ON m.facility_id = f.id
  `).all() as Array<Record<string, unknown>>;

  const today = new Date();
  const in7Days = new Date(today.getTime() + 7 * 86400000).toISOString().split('T')[0];
  const in30Days = new Date(today.getTime() + 30 * 86400000).toISOString().split('T')[0];

  for (const med of medicines) {
    const stock = med.current_stock as number;
    const threshold = med.reorder_threshold as number;
    const expiry = med.expiry_date as string;

    // Critical: stock < 20% of reorder threshold
    if (stock < threshold * 0.2) {
      outputs.push({
        type: 'StockCritical',
        severity: 'Critical',
        facilityId: med.facility_id as number,
        facilityName: med.facility_name as string,
        title: `Critical Stock: ${med.name}`,
        explanation: `${med.facility_name} has only ${stock} ${med.unit} of ${med.name} — just ${Math.round((stock / threshold) * 100)}% of the reorder threshold (${threshold}). Stock likely depleted within 3–5 days.`,
        data: { medicineId: med.id, medicineName: med.name, currentStock: stock, threshold, unit: med.unit },
      });
    } else if (stock < threshold) {
      // Warning: stock below threshold
      outputs.push({
        type: 'StockLow',
        severity: 'Warning',
        facilityId: med.facility_id as number,
        facilityName: med.facility_name as string,
        title: `Low Stock: ${med.name}`,
        explanation: `${med.facility_name} has ${stock} ${med.unit} of ${med.name}, below the reorder threshold of ${threshold}. Consider restocking within 7–10 days.`,
        data: { medicineId: med.id, medicineName: med.name, currentStock: stock, threshold, unit: med.unit },
      });
    }

    // Expiry alerts
    if (expiry && expiry <= in7Days) {
      outputs.push({
        type: 'ExpiryImminent',
        severity: 'Critical',
        facilityId: med.facility_id as number,
        facilityName: med.facility_name as string,
        title: `Expiry in <7 Days: ${med.name}`,
        explanation: `Batch ${med.batch_number} of ${med.name} at ${med.facility_name} expires on ${expiry}. Redistribute or return immediately.`,
        data: { medicineId: med.id, medicineName: med.name, batchNumber: med.batch_number, expiryDate: expiry },
      });
    } else if (expiry && expiry <= in30Days) {
      outputs.push({
        type: 'ExpiryWarning',
        severity: 'Warning',
        facilityId: med.facility_id as number,
        facilityName: med.facility_name as string,
        title: `Near Expiry: ${med.name}`,
        explanation: `Batch ${med.batch_number} of ${med.name} at ${med.facility_name} expires on ${expiry} (within 30 days). Plan usage or redistribution.`,
        data: { medicineId: med.id, medicineName: med.name, batchNumber: med.batch_number, expiryDate: expiry },
      });
    }
  }

  return outputs;
}

// ============================================================
// 4B: DEMAND FORECAST (moving average on patient visits)
// ============================================================
export function runDemandForecast(): AIOutput[] {
  const db = getDb();
  const outputs: AIOutput[] = [];

  const facilities = db.prepare('SELECT * FROM facilities').all() as Array<Record<string, unknown>>;

  for (const facility of facilities) {
    const visits = db.prepare(`
      SELECT visit_date, COUNT(*) as count
      FROM patient_visits
      WHERE facility_id = ?
      GROUP BY visit_date
      ORDER BY visit_date DESC
      LIMIT 14
    `).all(facility.id) as Array<{ visit_date: string; count: number }>;

    if (visits.length < 7) continue;

    const recent7 = visits.slice(0, 7).reduce((s, v) => s + v.count, 0) / 7;
    const prior7 = visits.slice(7, 14).reduce((s, v) => s + v.count, 0) / Math.max(visits.slice(7, 14).length, 1);

    const changePercent = prior7 > 0 ? ((recent7 - prior7) / prior7) * 100 : 0;

    if (changePercent > 30) {
      outputs.push({
        type: 'HighFootfall',
        severity: changePercent > 50 ? 'Critical' : 'Warning',
        facilityId: facility.id as number,
        facilityName: facility.name as string,
        title: `High Footfall Surge: ${facility.name}`,
        explanation: `Patient footfall at ${facility.name} is ${Math.round(changePercent)}% higher than the previous 7-day average (${Math.round(recent7)}/day vs ${Math.round(prior7)}/day). Additional staffing recommended.`,
        data: { recent7DayAvg: Math.round(recent7), prior7DayAvg: Math.round(prior7), changePercent: Math.round(changePercent) },
      });
    } else if (changePercent < -20) {
      outputs.push({
        type: 'LowFootfall',
        severity: 'Info',
        facilityId: facility.id as number,
        facilityName: facility.name as string,
        title: `Footfall Decline: ${facility.name}`,
        explanation: `Patient footfall at ${facility.name} is ${Math.abs(Math.round(changePercent))}% lower this week (${Math.round(recent7)}/day vs ${Math.round(prior7)}/day). May indicate seasonal variation.`,
        data: { recent7DayAvg: Math.round(recent7), prior7DayAvg: Math.round(prior7), changePercent: Math.round(changePercent) },
      });
    }
  }

  return outputs;
}

// ============================================================
// 4C: RESOURCE AI (surplus/deficit → transfer recommendations)
// ============================================================
export function runResourceAI(): AIOutput[] {
  const db = getDb();
  const outputs: AIOutput[] = [];

  // Find medicine surpluses and deficits
  const medicinesByName = db.prepare(`
    SELECT m.name, m.facility_id, m.current_stock, m.reorder_threshold, m.unit, f.name as facility_name
    FROM medicines m
    JOIN facilities f ON m.facility_id = f.id
    ORDER BY m.name, m.facility_id
  `).all() as Array<Record<string, unknown>>;

  const grouped: Record<string, typeof medicinesByName> = {};
  for (const row of medicinesByName) {
    const key = row.name as string;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(row);
  }

  for (const [name, rows] of Object.entries(grouped)) {
    const deficits = rows.filter(r => (r.current_stock as number) < (r.reorder_threshold as number));
    const surpluses = rows.filter(r => (r.current_stock as number) > (r.reorder_threshold as number) * 2);

    for (const deficit of deficits) {
      const bestSurplus = surpluses.sort((a, b) => (b.current_stock as number) - (a.current_stock as number))[0];
      if (bestSurplus) {
        const transferQty = Math.min(
          Math.floor(((bestSurplus.current_stock as number) - (bestSurplus.reorder_threshold as number) * 1.5)),
          (deficit.reorder_threshold as number) * 2
        );
        if (transferQty > 0) {
          outputs.push({
            type: 'MedicineTransfer',
            severity: (deficit.current_stock as number) < (deficit.reorder_threshold as number) * 0.2 ? 'Critical' : 'Warning',
            facilityId: deficit.facility_id as number,
            facilityName: deficit.facility_name as string,
            title: `Transfer ${name}: ${bestSurplus.facility_name} → ${deficit.facility_name}`,
            explanation: `${bestSurplus.facility_name} has ${bestSurplus.current_stock} ${deficit.unit} of ${name} (surplus). ${deficit.facility_name} has only ${deficit.current_stock} ${deficit.unit} (deficit). Recommend transferring ${transferQty} units.`,
            data: {
              medicine: name,
              quantity: transferQty,
              unit: deficit.unit,
              sourceFacilityId: bestSurplus.facility_id,
              sourceFacilityName: bestSurplus.facility_name,
              targetFacilityId: deficit.facility_id,
              targetFacilityName: deficit.facility_name,
            },
          });
        }
      }
    }
  }

  // Bed allocation signals
  const bedStats = db.prepare(`
    SELECT 
      f.id, f.name,
      COUNT(*) as total,
      SUM(CASE WHEN b.status = 'Available' THEN 1 ELSE 0 END) as available,
      SUM(CASE WHEN b.ward_type = 'ICU' AND b.status = 'Occupied' THEN 1 ELSE 0 END) as icu_occupied,
      SUM(CASE WHEN b.ward_type = 'ICU' THEN 1 ELSE 0 END) as icu_total
    FROM beds b
    JOIN facilities f ON b.facility_id = f.id
    GROUP BY f.id
  `).all() as Array<Record<string, unknown>>;

  for (const stats of bedStats) {
    const occupancy = 1 - ((stats.available as number) / (stats.total as number));
    const icuOccupancy = (stats.icu_total as number) > 0 ? (stats.icu_occupied as number) / (stats.icu_total as number) : 0;

    if (icuOccupancy > 0.9) {
      outputs.push({
        type: 'BedCritical',
        severity: 'Critical',
        facilityId: stats.id as number,
        facilityName: stats.name as string,
        title: `ICU Capacity Critical: ${stats.name}`,
        explanation: `${stats.name} ICU is at ${Math.round(icuOccupancy * 100)}% capacity (${stats.icu_occupied}/${stats.icu_total} beds occupied). Consider patient transfers to nearby facilities.`,
        data: { icuOccupied: stats.icu_occupied, icuTotal: stats.icu_total, icuOccupancyPercent: Math.round(icuOccupancy * 100) },
      });
    } else if (occupancy > 0.85) {
      outputs.push({
        type: 'BedFull',
        severity: 'Warning',
        facilityId: stats.id as number,
        facilityName: stats.name as string,
        title: `High Bed Occupancy: ${stats.name}`,
        explanation: `${stats.name} overall occupancy is ${Math.round(occupancy * 100)}% (only ${stats.available} beds available of ${stats.total}). Monitor closely for overflow.`,
        data: { available: stats.available, total: stats.total, occupancyPercent: Math.round(occupancy * 100) },
      });
    }
  }

  return outputs;
}

// ============================================================
// 4D: PERFORMANCE AI (composite facility score)
// ============================================================
export function runPerformanceAI(): AIOutput[] {
  const db = getDb();
  const outputs: AIOutput[] = [];

  const facilities = db.prepare('SELECT * FROM facilities').all() as Array<Record<string, unknown>>;

  const scores: Array<{ facility: Record<string, unknown>; score: number; breakdown: Record<string, number> }> = [];

  for (const facility of facilities) {
    const fid = facility.id;

    // 1. Average wait time score (lower is better)
    const waitResult = db.prepare(`
      SELECT AVG((julianday(wait_end) - julianday(wait_start)) * 1440) as avg_wait
      FROM patient_visits
      WHERE facility_id = ? AND wait_end IS NOT NULL AND wait_start IS NOT NULL
      AND visit_date >= date('now', '-7 days')
    `).get(fid) as { avg_wait: number | null };
    const avgWait = waitResult?.avg_wait ?? 30;
    const waitScore = Math.max(0, 100 - avgWait * 2); // 0 min = 100, 50 min = 0

    // 2. Bed turnover (available beds %)
    const bedResult = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) as available
      FROM beds WHERE facility_id = ?
    `).get(fid) as { total: number; available: number };
    const bedScore = bedResult.total > 0 ? (bedResult.available / bedResult.total) * 100 : 50;

    // 3. Stock health (% medicines above threshold)
    const stockResult = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN current_stock >= reorder_threshold THEN 1 ELSE 0 END) as healthy
      FROM medicines WHERE facility_id = ?
    `).get(fid) as { total: number; healthy: number };
    const stockScore = stockResult.total > 0 ? (stockResult.healthy / stockResult.total) * 100 : 50;

    // 4. Doctor attendance rate (last 7 days)
    const attResult = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present
      FROM attendance_records
      WHERE facility_id = ? AND date >= date('now', '-7 days')
    `).get(fid) as { total: number; present: number };
    const attScore = attResult.total > 0 ? (attResult.present / attResult.total) * 100 : 50;

    // 5. Equipment operational rate
    const eqResult = db.prepare(`
      SELECT COUNT(*) as total, SUM(CASE WHEN status = 'Operational' THEN 1 ELSE 0 END) as operational
      FROM equipment WHERE facility_id = ?
    `).get(fid) as { total: number; operational: number };
    const eqScore = eqResult.total > 0 ? (eqResult.operational / eqResult.total) * 100 : 100;

    // Weighted composite score
    // Wait time: 25%, Stock: 25%, Attendance: 20%, Equipment: 20%, Beds: 10%
    const composite = Math.round(
      waitScore * 0.25 + stockScore * 0.25 + attScore * 0.20 + eqScore * 0.20 + bedScore * 0.10
    );

    scores.push({
      facility,
      score: composite,
      breakdown: {
        waitTimeScore: Math.round(waitScore),
        stockScore: Math.round(stockScore),
        attendanceScore: Math.round(attScore),
        equipmentScore: Math.round(eqScore),
        bedScore: Math.round(bedScore),
      },
    });

    if (composite < 50) {
      outputs.push({
        type: 'UnderperformerFlag',
        severity: 'Warning',
        facilityId: fid as number,
        facilityName: facility.name as string,
        title: `Underperformer Flag: ${facility.name} (Score: ${composite}/100)`,
        explanation: `${facility.name} scored ${composite}/100 on the composite performance index. Key drags: wait time (${Math.round(waitScore)}/100), stock health (${Math.round(stockScore)}/100), attendance (${Math.round(attScore)}/100).`,
        data: { score: composite, breakdown: { waitTimeScore: Math.round(waitScore), stockScore: Math.round(stockScore), attendanceScore: Math.round(attScore), equipmentScore: Math.round(eqScore), bedScore: Math.round(bedScore) } },
      });
    }
  }

  // Add district ranking summary
  const ranked = scores.sort((a, b) => b.score - a.score);
  outputs.push({
    type: 'FacilityRanking',
    severity: 'Info',
    facilityId: 0,
    facilityName: 'District',
    title: 'District Facility Performance Ranking',
    explanation: `Top performer: ${ranked[0]?.facility.name} (${ranked[0]?.score}/100). Needs attention: ${ranked[ranked.length - 1]?.facility.name} (${ranked[ranked.length - 1]?.score}/100).`,
    data: { ranking: ranked.map(r => ({ facilityId: r.facility.id, facilityName: r.facility.name, score: r.score, breakdown: r.breakdown })) },
  });

  return outputs;
}

// ============================================================
// 4E: DISEASE DETECTION (anomaly detection on case volume)
// ============================================================
export function runDiseaseDetection(): AIOutput[] {
  const db = getDb();
  const outputs: AIOutput[] = [];

  // Aggregate disease codes by facility and rolling window
  const diseaseCounts = db.prepare(`
    SELECT 
      facility_id, disease_code,
      COUNT(*) as recent_count,
      SUM(CASE WHEN visit_date >= date('now', '-7 days') THEN 1 ELSE 0 END) as last7,
      SUM(CASE WHEN visit_date >= date('now', '-14 days') AND visit_date < date('now', '-7 days') THEN 1 ELSE 0 END) as prev7
    FROM patient_visits
    WHERE disease_code IS NOT NULL
    AND visit_date >= date('now', '-14 days')
    GROUP BY facility_id, disease_code
    HAVING last7 >= 3
  `).all() as Array<Record<string, unknown>>;

  const diseaseNames: Record<string, string> = {
    'J11': 'Influenza/Flu', 'A09': 'Diarrhoeal Disease', 'B50': 'Malaria',
    'E11': 'Type 2 Diabetes', 'I10': 'Hypertension', 'K29': 'Gastritis', 'J18': 'Pneumonia',
  };

  const facilities = db.prepare('SELECT id, name FROM facilities').all() as Array<{ id: number; name: string }>;
  const facilityMap = Object.fromEntries(facilities.map(f => [f.id, f.name]));

  for (const row of diseaseCounts) {
    const last7 = row.last7 as number;
    const prev7 = (row.prev7 as number) || 1;
    const changeRatio = last7 / prev7;
    const diseaseName = diseaseNames[row.disease_code as string] || row.disease_code as string;

    if (changeRatio > 2.5 && last7 >= 5) {
      outputs.push({
        type: 'OutbreakAlert',
        severity: 'Critical',
        facilityId: row.facility_id as number,
        facilityName: facilityMap[row.facility_id as number] || 'Unknown',
        title: `Outbreak Alert: ${diseaseName} at ${facilityMap[row.facility_id as number] || 'Unknown'}`,
        explanation: `${diseaseName} cases at ${facilityMap[row.facility_id as number] || 'Unknown'} jumped ${Math.round(changeRatio * 100 - 100)}% in the last 7 days (${last7} cases vs ${prev7} in previous week). Possible cluster — investigation recommended.`,
        data: { diseaseCode: row.disease_code, diseaseName, last7, prev7, changeRatio: Math.round(changeRatio * 10) / 10 },
      });
    } else if (changeRatio > 1.5 && last7 >= 3) {
      outputs.push({
        type: 'DiseaseTrend',
        severity: 'Warning',
        facilityId: row.facility_id as number,
        facilityName: facilityMap[row.facility_id as number] || 'Unknown',
        title: `Rising Trend: ${diseaseName}`,
        explanation: `${diseaseName} cases increased ${Math.round(changeRatio * 100 - 100)}% week-over-week at ${facilityMap[row.facility_id as number] || 'Unknown'} (${last7} vs ${prev7} cases). Monitor closely.`,
        data: { diseaseCode: row.disease_code, diseaseName, last7, prev7, changeRatio: Math.round(changeRatio * 10) / 10 },
      });
    }
  }

  return outputs;
}

// ============================================================
// MASTER RUNNER: Run all AI sub-systems
// ============================================================
export function runAllAI(): { results: AIOutput[]; generatedAt: string } {
  const results = [
    ...runStockPrediction(),
    ...runDemandForecast(),
    ...runResourceAI(),
    ...runPerformanceAI(),
    ...runDiseaseDetection(),
  ];

  // Deduplicate by title+facilityId
  const seen = new Set<string>();
  const unique = results.filter(r => {
    const key = `${r.facilityId}-${r.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { results: unique, generatedAt: new Date().toISOString() };
}
