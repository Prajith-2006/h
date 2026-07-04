'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, StatusBadge } from '@/components/ui/GlassCard';
import { RefreshCw, Activity, ShieldAlert, FlaskConical, AlertTriangle } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface LabTest {
  id: number;
  facility_id: number;
  facility_name: string;
  name: string;
  category: string;
  available: number;
  turnaround_hours: number;
}

interface Equipment {
  id: number;
  facility_id: number;
  facility_name: string;
  name: string;
  equipment_type: string;
  status: 'Operational' | 'Down' | 'Maintenance' | 'Retired';
  last_serviced: string;
}

interface Reagent {
  id: number;
  facility_id: number;
  facility_name: string;
  name: string;
  stock_level: number;
  unit: string;
  reorder_threshold: number;
  expiry_date: string;
}

export default function LaboratoryPage() {
  const [facilities, setFacilities] = useState<{ id: number; name: string }[]>([]);
  const [selectedFacility, setSelectedFacility] = useState('');
  const [loading, setLoading] = useState(true);

  // States
  const [tests, setTests] = useState<LabTest[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [reagents, setReagents] = useState<Reagent[]>([]);

  const fetchLabData = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (selectedFacility) q.append('facilityId', selectedFacility);

      const res = await fetch(`/api/laboratory?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTests(data.tests || []);
        setEquipment(data.equipment || []);
        setReagents(data.reagents || []);
      }
    } catch {
      toast.error('Could not load lab diagnostic ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabData();

    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, [selectedFacility]);

  // Adjust equipment status
  const toggleEquipmentStatus = async (eqId: number, currentStatus: string) => {
    const nextStatus = currentStatus === 'Operational' ? 'Down' : currentStatus === 'Down' ? 'Maintenance' : 'Operational';
    try {
      const res = await fetch('/api/laboratory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'equipment', id: eqId, status: nextStatus }),
      });
      if (res.ok) {
        toast.success(`Equipment status updated to ${nextStatus}`);
        fetchLabData();
      } else {
        toast.error('Failed to change status');
      }
    } catch {
      toast.error('Error contacting laboratory API');
    }
  };

  // Adjust Reagent stock level
  const adjustReagentStock = async (reagentId: number, currentStock: number, change: number) => {
    const newStock = Math.max(0, currentStock + change);
    try {
      const res = await fetch('/api/laboratory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'reagent', id: reagentId, stock_level: newStock }),
      });
      if (res.ok) {
        toast.success(`Reagent stock count adjusted to ${newStock}`);
        fetchLabData();
      } else {
        toast.error('Adjustment failed');
      }
    } catch {
      toast.error('Error posting reagent updates');
    }
  };

  // Get Reagent Stock Fill class
  const getStockFillClass = (r: Reagent) => {
    if (r.stock_level < r.reorder_threshold * 0.3) return 'stock-bar-critical';
    if (r.stock_level < r.reorder_threshold) return 'stock-bar-warning';
    return 'stock-bar-success';
  };

  return (
    <div className="space-y-6 font-sans">
      <Toaster position="top-right" />
      <SectionHeader
        title="Laboratory & Diagnostic Services"
        subtitle="Track lab test availability lists, analyzer diagnostics equipment logs, and biological reagent inventories."
        actions={
          <div className="flex gap-2">
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="">All District Labs</option>
              {facilities.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <button onClick={fetchLabData} className="btn btn-glass btn-sm">
              <RefreshCw size={15} />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Reagent Inventory */}
        <GlassCard className="p-5 flex flex-col h-[520px]" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
            <FlaskConical size={16} className="text-cyan-500" /> Reagent Stocks Ledger
          </h3>
          <p className="text-[10px] text-[var(--text-secondary)] mb-4">Stock buffer grids warning on critical assay components.</p>
          
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {loading ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">Loading reagents...</p>
            ) : reagents.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">No reagents tracked.</p>
            ) : (
              reagents.map((r) => (
                <div key={r.id} className="p-3 rounded-xl glass border border-white/5 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-semibold text-xs text-[var(--text-primary)] block leading-tight">{r.name}</span>
                      <span className="text-[9px] text-[var(--text-secondary)]">{r.facility_name}</span>
                    </div>
                    <span className="font-bold text-xs">{r.stock_level} {r.unit}</span>
                  </div>

                  {/* Reagent bar */}
                  <div className="stock-bar-track">
                    <div
                      className={`stock-bar-fill ${getStockFillClass(r)}`}
                      style={{ width: `${Math.min(100, (r.stock_level / (r.reorder_threshold * 2)) * 100)}%` }}
                    />
                  </div>

                  <div className="flex justify-between items-center text-[10px] mt-1">
                    <span className="text-[var(--text-secondary)]">Threshold: {r.reorder_threshold}</span>
                    <div className="flex gap-1.5">
                      <button onClick={() => adjustReagentStock(r.id, r.stock_level, -5)} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 hover:bg-white/10 font-bold">-5</button>
                      <button onClick={() => adjustReagentStock(r.id, r.stock_level, 5)} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 hover:bg-white/10 font-bold">+5</button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        {/* Equipment board */}
        <GlassCard className="p-5 flex flex-col h-[520px]" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
            <Activity size={16} className="text-emerald-500" /> Equipment Diagnostic Monitor
          </h3>
          <p className="text-[10px] text-[var(--text-secondary)] mb-4">Click operational tiles to report breakdown/maintenance cycles.</p>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {loading ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">Loading equipment status...</p>
            ) : equipment.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">No equipment logs registered.</p>
            ) : (
              equipment.map((eq) => (
                <div
                  key={eq.id}
                  onClick={() => toggleEquipmentStatus(eq.id, eq.status)}
                  className="p-3 rounded-xl glass border border-white/5 cursor-pointer hover:border-white/20 transition-all flex items-center justify-between"
                  title="Click to toggle operational status"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs text-[var(--text-primary)] truncate">{eq.name}</div>
                    <div className="text-[9px] text-[var(--text-secondary)] truncate">{eq.equipment_type} · {eq.facility_name}</div>
                    <div className="text-[9px] text-[var(--text-secondary)] mt-1 opacity-70">Last Serviced: {eq.last_serviced}</div>
                  </div>
                  <div>
                    <StatusBadge status={eq.status} pulse={eq.status === 'Down'} />
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        {/* Diagnostic Test Catalog */}
        <GlassCard className="p-5 flex flex-col h-[520px]" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
            <ShieldAlert size={16} className="text-purple-500" /> Test Directory Capacity
          </h3>
          <p className="text-[10px] text-[var(--text-secondary)] mb-4">Shows active diagnostic catalog listings across clinics.</p>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {loading ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">Loading test categories...</p>
            ) : tests.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-secondary)] py-12">No tests configured.</p>
            ) : (
              tests.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl glass border border-white/5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-[var(--text-primary)] leading-tight">{t.name}</span>
                    <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5">{t.facility_name}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] text-[var(--text-secondary)]">{t.turnaround_hours}h TAT</span>
                    <StatusBadge status={t.available === 1 ? 'Available' : 'Down'} />
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
export const dynamic = 'force-dynamic';
