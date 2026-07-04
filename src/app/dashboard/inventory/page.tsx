'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, StatusBadge } from '@/components/ui/GlassCard';
import { GlassCard } from '@/components/ui/GlassCard';
import { Plus, Search, Filter, AlertCircle, RefreshCw, Layers } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Medicine {
  id: number;
  name: string;
  facility_id: number;
  facility_name: string;
  category: string;
  current_stock: number;
  reorder_threshold: number;
  unit: string;
  batch_number: string;
  expiry_date: string;
  status: 'Critical' | 'Low' | 'OK';
  expiryStatus: 'Expired' | 'NearExpiry' | 'OK';
}

interface Facility {
  id: number;
  name: string;
}

export default function InventoryPage() {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [filteredFacility, setFilteredFacility] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAdd, setShowAdd] = useState(false);
  const [showUpdate, setShowUpdate] = useState<Medicine | null>(null);

  // Form states
  const [newMed, setNewMed] = useState({
    facility_id: '',
    name: '',
    unit: 'tablets',
    current_stock: 100,
    reorder_threshold: 50,
    category: 'General',
    batch_number: '',
    expiry_date: '',
  });

  const [updateStockVal, setUpdateStockVal] = useState(0);
  const [updateReason, setUpdateReason] = useState('Dispensed');

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (filteredFacility) q.append('facilityId', filteredFacility);
      if (search) q.append('search', search);
      if (category) q.append('category', category);
      if (lowStockOnly) q.append('lowStock', 'true');

      const res = await fetch(`/api/inventory?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setMedicines(data.medicines || []);
      }
    } catch {
       toast.error('Could not fetch inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
    
    // Load facilities for filters & additions
    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, [filteredFacility, search, category, lowStockOnly]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMed.facility_id || !newMed.name) {
      toast.error('Fill in all required fields');
      return;
    }
    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMed),
      });
      if (res.ok) {
        toast.success('Successfully added medicine');
        setShowAdd(false);
        fetchInventory();
      } else {
        toast.error('Failed to add medicine');
      }
    } catch {
      toast.error('Network error keying inventory');
    }
  };

  const handleUpdate = async () => {
    if (!showUpdate) return;
    try {
      const res = await fetch('/api/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: showUpdate.id, current_stock: updateStockVal, reason: updateReason }),
      });
      if (res.ok) {
        toast.success('Successfully updated stock');
        setShowUpdate(null);
        fetchInventory();
      } else {
        toast.error('Failed to update stock');
      }
    } catch {
      toast.error('Network error keying update');
    }
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <SectionHeader
        title="Medicine Inventory"
        subtitle="Manage pharmacy supplies, drug batches, safety stock thresholds, and expiry logs."
        actions={
          <button onClick={() => setShowAdd(true)} className="btn btn-primary btn-sm flex items-center gap-1.5">
            <Plus size={16} /> Add Stock Received
          </button>
        }
      />

      {/* Filter and search bar */}
      <GlassCard className="p-4 grid grid-cols-1 md:grid-cols-5 gap-3" hover={false}>
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medicine name..."
            className="form-input pl-9"
          />
          <Search size={16} className="absolute left-3 top-3 text-[var(--text-secondary)]" />
        </div>

        <div>
          <select
            value={filteredFacility}
            onChange={(e) => setFilteredFacility(e.target.value)}
            className="form-input"
          >
            <option value="">All Facilities</option>
            {facilities.map(f => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="form-input"
          >
            <option value="">All Categories</option>
            <option value="Analgesic">Analgesic</option>
            <option value="Antibiotic">Antibiotic</option>
            <option value="Antidiabetic">Antidiabetic</option>
            <option value="Antihypertensive">Antihypertensive</option>
            <option value="Respiratory">Respiratory</option>
            <option value="IV Fluid">IV Fluid</option>
            <option value="Nutritional">Nutritional</option>
          </select>
        </div>

        <div className="flex items-center gap-2 px-2">
          <input
            type="checkbox"
            id="lowStockCheck"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
            className="rounded border-[var(--glass-border)] h-4 w-4 bg-[var(--glass-bg)] accent-[var(--accent-primary)]"
          />
          <label htmlFor="lowStockCheck" className="text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
            Low Stock Only
          </label>
        </div>

        <button onClick={fetchInventory} className="btn btn-glass btn-sm flex items-center justify-center gap-1.5">
          <RefreshCw size={15} /> Refresh Grid
        </button>
      </GlassCard>

      {/* Grid listing */}
      <GlassCard className="overflow-hidden" hover={false}>
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--text-secondary)]">Loading medicine records...</div>
        ) : medicines.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-secondary)]">No medicines matching criteria found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Facility</th>
                  <th>Category</th>
                  <th>Current Stock</th>
                  <th>Threshold</th>
                  <th>Batch / Expiry</th>
                  <th>Alert Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {medicines.map((m) => (
                  <tr key={m.id} className="card-enter">
                    <td>
                      <div className="font-semibold text-[var(--text-primary)]">{m.name}</div>
                      <div className="text-[10px] text-[var(--text-secondary)]">ID: #{m.id}</div>
                    </td>
                    <td className="text-xs font-medium text-[var(--text-secondary)]">{m.facility_name}</td>
                    <td className="text-xs"><span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[var(--text-secondary)]">{m.category}</span></td>
                    <td className="font-data font-semibold">
                      {m.current_stock} <span className="text-xs font-normal text-[var(--text-secondary)]">{m.unit}</span>
                    </td>
                    <td className="font-data text-xs text-[var(--text-secondary)]">{m.reorder_threshold}</td>
                    <td className="text-xs">
                      <div><span className="text-[10px] text-[var(--text-secondary)]">Batch:</span> <code className="bg-black/10 px-1 rounded">{m.batch_number || 'N/A'}</code></div>
                      <div className="mt-0.5">
                        <span className="text-[10px] text-[var(--text-secondary)]">Expires:</span>{' '}
                        <span className={m.expiryStatus === 'Expired' ? 'text-[var(--accent-critical)] font-bold' : m.expiryStatus === 'NearExpiry' ? 'text-[var(--accent-warning)] font-semibold' : 'text-inherit'}>
                          {m.expiry_date || 'N/A'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-col gap-1 items-start">
                        {m.status === 'Critical' && <StatusBadge status="Critical" pulse />}
                        {m.status === 'Low' && <StatusBadge status="Warning" />}
                        {m.status === 'OK' && <StatusBadge status="Available" />}
                        {m.expiryStatus === 'Expired' && <span className="badge badge-critical badge-pulse text-[10px] py-px">Expired</span>}
                        {m.expiryStatus === 'NearExpiry' && <span className="badge badge-warning text-[10px] py-px">Near Expiry</span>}
                      </div>
                    </td>
                    <td>
                      <button
                        onClick={() => { setShowUpdate(m); setUpdateStockVal(m.current_stock); }}
                        className="btn btn-glass btn-sm text-xs font-semibold py-1 px-2.5 rounded-lg"
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <GlassCard className="w-full max-w-lg p-6 glass-strong" hover={false}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)] mb-4">
              <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">Add Stock Received</h3>
              <button onClick={() => setShowAdd(false)} className="text-[var(--text-secondary)] hover:text-white">✕</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Facility *</label>
                  <select
                    value={newMed.facility_id}
                    onChange={(e) => setNewMed({ ...newMed, facility_id: e.target.value })}
                    className="form-input"
                    required
                  >
                    <option value="">Select Facility</option>
                    {facilities.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Category</label>
                  <input
                    type="text"
                    value={newMed.category}
                    onChange={(e) => setNewMed({ ...newMed, category: e.target.value })}
                    className="form-input"
                    placeholder="e.g. Antibiotic"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Medicine Name *</label>
                <input
                  type="text"
                  value={newMed.name}
                  onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                  placeholder="e.g. Amoxicillin 250mg"
                  className="form-input"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="form-label">Current Stock</label>
                  <input
                    type="number"
                    value={newMed.current_stock}
                    onChange={(e) => setNewMed({ ...newMed, current_stock: Number(e.target.value) })}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Reorder Threshold</label>
                  <input
                    type="number"
                    value={newMed.reorder_threshold}
                    onChange={(e) => setNewMed({ ...newMed, reorder_threshold: Number(e.target.value) })}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Unit Type</label>
                  <select
                    value={newMed.unit}
                    onChange={(e) => setNewMed({ ...newMed, unit: e.target.value })}
                    className="form-input"
                  >
                    <option value="tablets">tablets</option>
                    <option value="capsules">capsules</option>
                    <option value="sachets">sachets</option>
                    <option value="bottles">bottles</option>
                    <option value="vials">vials</option>
                    <option value="bags">bags</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Batch Number</label>
                  <input
                    type="text"
                    value={newMed.batch_number}
                    onChange={(e) => setNewMed({ ...newMed, batch_number: e.target.value })}
                    placeholder="BATCH-N15"
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Expiry Date</label>
                  <input
                    type="date"
                    value={newMed.expiry_date}
                    onChange={(e) => setNewMed({ ...newMed, expiry_date: e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button type="button" onClick={() => setShowAdd(false)} className="btn btn-glass btn-sm">Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Add Stock</button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* Adjust Modal */}
      {showUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md p-6 glass-strong" hover={false}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)] mb-4">
              <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">Dispensary Stock Adjustment</h3>
              <button onClick={() => setShowUpdate(null)} className="text-[var(--text-secondary)] hover:text-white">✕</button>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">Adjusting stock levels for <span className="font-bold text-[var(--text-primary)]">{showUpdate.name}</span> at <span className="italic">{showUpdate.facility_name}</span>.</p>

              <div>
                <label className="form-label">Adjust Current Stock Count ({showUpdate.unit})</label>
                <input
                  type="number"
                  value={updateStockVal}
                  onChange={(e) => setUpdateStockVal(Number(e.target.value))}
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Reason for log change</label>
                <select
                  value={updateReason}
                  onChange={(e) => setUpdateReason(e.target.value)}
                  className="form-input"
                >
                  <option value="Dispensed">Dispensing to Patients</option>
                  <option value="Audit correction">Inventory Audit Correction</option>
                  <option value="Spoiled/Damaged">Spoiled / Damaged Batch Disposal</option>
                  <option value="Local redistribution">Local Redistribution Shift</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button type="button" onClick={() => setShowUpdate(null)} className="btn btn-glass btn-sm">Cancel</button>
                <button type="button" onClick={handleUpdate} className="btn btn-primary btn-sm">Save Changes</button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
export const dynamic = 'force-dynamic';
