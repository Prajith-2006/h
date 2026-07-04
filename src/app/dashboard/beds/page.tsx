'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, StatCard, StatusBadge } from '@/components/ui/GlassCard';
import { RefreshCw, LayoutGrid, CheckCircle2, AlertOctagon, Ban } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Bed {
  id: number;
  facility_id: number;
  facility_name: string;
  bed_number: string;
  ward_type: 'General' | 'ICU' | 'Emergency' | 'Maternity' | 'Pediatric';
  status: 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';
  patient_id?: string | null;
  admitted_at?: string | null;
}

interface FacilityStats {
  id: number;
  name: string;
  total: number;
  available: number;
  occupied: number;
  icu_total: number;
  icu_occupied: number;
  emergency_total: number;
  emergency_occupied: number;
}

export default function BedsPage() {
  const [beds, setBeds] = useState<Bed[]>([]);
  const [stats, setStats] = useState<FacilityStats[]>([]);
  const [facilities, setFacilities] = useState<{ id: number; name: string }[]>([]);
  const [filteredFacility, setFilteredFacility] = useState('');
  const [filteredWard, setFilteredWard] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal actions
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);

  const fetchBeds = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (filteredFacility) q.append('facilityId', filteredFacility);
      if (filteredWard) q.append('wardType', filteredWard);

      const res = await fetch(`/api/beds?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setBeds(data.beds || []);
        setStats(data.stats || []);
      }
    } catch {
      toast.error('Could not load bed data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBeds();

    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, [filteredFacility, filteredWard]);

  const handleStatusChange = async (newStatus: 'Available' | 'Occupied' | 'Reserved' | 'Maintenance', patientId?: string) => {
    if (!selectedBed) return;
    try {
      const res = await fetch('/api/beds', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedBed.id,
          status: newStatus,
          patient_id: patientId || null
        }),
      });

      if (res.ok) {
        toast.success(`Bed ${selectedBed.bed_number} status updated to ${newStatus}`);
        setSelectedBed(null);
        fetchBeds();
      } else {
        toast.error('Failed to update bed status');
      }
    } catch {
      toast.error('Network error during bed check');
    }
  };

  // Compile summary statistics
  const currentTotal = stats.reduce((acc, s) => acc + s.total, 0);
  const currentAvailable = stats.reduce((acc, s) => acc + s.available, 0);
  const currentICUTotal = stats.reduce((acc, s) => acc + s.icu_total, 0);
  const currentICUAvailable = stats.reduce((acc, s) => acc + (s.icu_total - s.icu_occupied), 0);
  const currentEmergencyTotal = stats.reduce((acc, s) => acc + s.emergency_total, 0);
  const currentEmergencyAvailable = stats.reduce((acc, s) => acc + (s.emergency_total - s.emergency_occupied), 0);

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <SectionHeader
        title="Bed Management Dashboard"
        subtitle="Live census trackers for ICU, Emergency, and ward beds. Click on tiles to admit, reserve, or discharge patients."
        actions={
          <div className="flex gap-2">
            <select
              value={filteredFacility}
              onChange={(e) => setFilteredFacility(e.target.value)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="">All Facilities</option>
              {facilities.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>

            <select
              value={filteredWard}
              onChange={(e) => setFilteredWard(e.target.value)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="">All Wards</option>
              <option value="General">General Ward</option>
              <option value="ICU">ICU</option>
              <option value="Emergency">Emergency</option>
              <option value="Maternity">Maternity</option>
              <option value="Pediatric">Pediatric</option>
            </select>

            <button onClick={fetchBeds} className="btn btn-glass btn-sm">
              <RefreshCw size={15} />
            </button>
          </div>
        }
      />

      {/* Stats summaries */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Ward Bed Capacity"
          value={currentTotal}
          icon={<LayoutGrid size={20} />}
          subtext={`${currentAvailable} beds currently unoccupied`}
        />
        <StatCard
          label="Bed Occupancy Rate"
          value={`${currentTotal > 0 ? Math.round(((currentTotal - currentAvailable) / currentTotal) * 100) : 0}%`}
          colorClass="text-emerald-500"
          icon={<CheckCircle2 size={20} />}
          subtext="Occupied district beds"
        />
        <StatCard
          label="ICU Availability"
          value={`${currentICUAvailable} / ${currentICUTotal}`}
          colorClass={currentICUTotal > 0 && (currentICUAvailable / currentICUTotal) < 0.2 ? 'text-[var(--accent-critical)]' : 'text-amber-500'}
          icon={<AlertOctagon size={20} />}
          badge={currentICUTotal > 0 && (currentICUAvailable / currentICUTotal) < 0.2 ? <span className="badge badge-critical px-2 py-0.5 text-[9px] rounded badge-pulse">CRITICAL</span> : null}
          subtext="Unoccupied ICU slots"
        />
        <StatCard
          label="Emergency Room Slots"
          value={`${currentEmergencyAvailable} / ${currentEmergencyTotal}`}
          colorClass="text-cyan-500"
          icon={<Ban size={20} />}
          subtext="Unoccupied emergency slots"
        />
      </div>

      {/* Bed tiles grid */}
      <GlassCard className="p-6" hover={false}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)]">Ward Bed Grid Map</h3>
          <div className="flex gap-4 text-xs font-semibold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded bed-available" /> Free</span>
            <span className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded bed-occupied" /> Occupied</span>
            <span className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded bed-reserved" /> Reserved</span>
            <span className="flex items-center gap-1.5"><div className="w-3.5 h-3.5 rounded bed-maintenance" /> Maintenance</span>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-sm py-12 text-[var(--text-secondary)]">Loading ward beds layout...</p>
        ) : beds.length === 0 ? (
          <p className="text-center text-sm py-12 text-[var(--text-secondary)]">No beds matched filters.</p>
        ) : (
          <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-16 gap-3">
            {beds.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBed(b)}
                className={`bed-tile ${b.status === 'Available' ? 'bed-available' : b.status === 'Occupied' ? 'bed-occupied' : b.status === 'Reserved' ? 'bed-reserved' : 'bed-maintenance'}`}
                title={`Bed: ${b.bed_number}\nWard: ${b.ward_type}\nStatus: ${b.status}\nFacility: ${b.facility_name}`}
              >
                {b.bed_number}
              </button>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Bed Interaction Modal */}
      {selectedBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <GlassCard className="w-full max-w-sm p-6 glass-strong" hover={false}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)] mb-4">
              <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">Manage Bed Status</h3>
              <button onClick={() => setSelectedBed(null)} className="text-[var(--text-secondary)] hover:text-white">✕</button>
            </div>
            
            <div className="space-y-4">
              <div className="text-sm">
                <div><span className="text-[var(--text-secondary)]">Bed Code:</span> <span className="font-bold text-[var(--text-primary)]">{selectedBed.bed_number}</span></div>
                <div className="mt-1"><span className="text-[var(--text-secondary)]">Ward Type:</span> <span className="font-semibold">{selectedBed.ward_type}</span></div>
                <div className="mt-1"><span className="text-[var(--text-secondary)]">Facility:</span> <span>{selectedBed.facility_name}</span></div>
                <div className="mt-1"><span className="text-[var(--text-secondary)]">Current status:</span> <span className="ml-1"><StatusBadge status={selectedBed.status} /></span></div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[var(--glass-border)]">
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--text-secondary)]">Select Action</label>
                
                {selectedBed.status !== 'Occupied' && (
                  <button
                    onClick={() => {
                      const patId = prompt('Enter Patient Registration ID (optional):');
                      handleStatusChange('Occupied', patId || `PAT-AUTO-${Math.floor(Math.random()*1000)}`);
                    }}
                    className="btn btn-primary text-xs"
                  >
                    Admit Patient to Bed
                  </button>
                )}

                {selectedBed.status === 'Occupied' && (
                  <button
                    onClick={() => handleStatusChange('Available')}
                    className="btn btn-success text-xs"
                  >
                    Discharge / Mark Empty
                  </button>
                )}

                {selectedBed.status !== 'Reserved' && (
                  <button
                    onClick={() => handleStatusChange('Reserved')}
                    className="btn btn-warning text-xs text-black"
                  >
                    Reserve Bed for Incoming Transfer
                  </button>
                )}

                {selectedBed.status !== 'Maintenance' && (
                  <button
                    onClick={() => handleStatusChange('Maintenance')}
                    className="btn btn-glass text-xs"
                  >
                    Mark in Maintenance
                  </button>
                )}

                {selectedBed.status !== 'Available' && selectedBed.status !== 'Occupied' && (
                  <button
                    onClick={() => handleStatusChange('Available')}
                    className="btn btn-glass text-xs"
                  >
                    Release Bed
                  </button>
                )}
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
export const dynamic = 'force-dynamic';
