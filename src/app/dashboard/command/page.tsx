'use client';

import React, { useState, useEffect } from 'react';
import nextDynamic from 'next/dynamic';
import { SectionHeader, GlassCard, StatCard, StatusBadge } from '@/components/ui/GlassCard';
import { Pill, Users, Bed, UserCheck, ShieldAlert, Sparkles, RefreshCw, ArrowRightLeft } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

// Dynamically load the layout map to guarantee absolute SSR protection
const DistrictMap = nextDynamic(() => import('@/components/map/DistrictMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full glass border border-white/10 rounded-2xl flex items-center justify-center text-xs text-[var(--text-secondary)]">
      Gating map window parameters...
    </div>
  )
});


interface DashboardStats {
  patients: { total: number; avg_wait_mins: number };
  inventory: { total: number; critical: number };
  beds: { total: number; occupied: number };
  attendance: { total: number; present: number };
}

interface ActionCard {
  id: number;
  action_type: string;
  severity: string;
  title: string;
  description: string;
  explanation: string;
  status: string;
  payload: string;
}

export default function CommandCenterPage() {
  const [stats, setStats] = useState<DashboardStats>({
    patients: { total: 0, avg_wait_mins: 0 },
    inventory: { total: 0, critical: 0 },
    beds: { total: 0, occupied: 0 },
    attendance: { total: 0, present: 0 }
  });
  const [actions, setActions] = useState<ActionCard[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCommandData = async () => {
    setLoading(true);
    try {
      // 1. Fetch patients today
      const pRes = await fetch('/api/patients?period=day');
      const pData = pRes.ok ? await pRes.json() : null;

      // 2. Fetch inventory critical
      const iRes = await fetch('/api/inventory?lowStock=true');
      const iData = iRes.ok ? await iRes.json() : null;

      // 3. Fetch bed count
      const bRes = await fetch('/api/beds');
      const bData = bRes.ok ? await bRes.json() : null;

      // 4. Fetch attendance
      const aRes = await fetch('/api/attendance');
      const aData = aRes.ok ? await aRes.json() : null;

      // 5. Fetch decisions
      const dRes = await fetch('/api/decisions?status=Pending');
      const dData = dRes.ok ? await dRes.json() : null;

      // 6. Fetch alerts
      const alRes = await fetch('/api/alerts?status=Active');
      const alData = alRes.ok ? await alRes.json() : null;

      // Bed aggregates
      const bedsTotal = bData?.beds?.length || 0;
      const bedsOccupied = bData?.beds?.filter((b: any) => b.status === 'Occupied').length || 0;

      // Doctor aggregates
      const doctorsTotal = aData?.roster?.length || 0;
      const doctorsPresent = aData?.roster?.filter((d: any) => d.status === 'Present').length || 0;

      setStats({
        patients: {
          total: pData?.today?.total || 0,
          avg_wait_mins: pData?.today?.avg_wait_mins || 0
        },
        inventory: {
          total: (iData?.medicines || []).length, // items low stock
          critical: (iData?.medicines || []).filter((m: any) => m.status === 'Critical').length
        },
        beds: { total: bedsTotal, occupied: bedsOccupied },
        attendance: { total: doctorsTotal, present: doctorsPresent }
      });

      if (dData?.actions) setActions(dData.actions.slice(0, 3)); // show top 3
      if (alData?.alerts) setAlerts(alData.alerts.slice(0, 4));
    } catch {
       toast.error('Could not refresh Command Center metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommandData();
    const interval = setInterval(fetchCommandData, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const approveAction = async (actionId: number) => {
    try {
      const res = await fetch('/api/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId, actionStatus: 'Approved' }),
      });
      if (res.ok) {
        toast.success('Action successfully executed');
        fetchCommandData();
      } else {
        toast.error('Failed to execute recommendation');
      }
    } catch {
       toast.error('Network Error resolving action');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <Toaster position="top-right" />
      <SectionHeader
        title="District Command Center"
        subtitle="Varanasi District healthcare command center. Monitor stock outages, beds utilization, and dispatch actions."
        actions={
          <button onClick={fetchCommandData} className="btn btn-glass btn-sm flex items-center justify-center gap-1.5">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh Map & Data
          </button>
        }
      />

      {/* KPI Counters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Today's Registered Patients"
          value={stats.patients.total}
          icon={<Users size={20} />}
          subtext={`Avg Consultation Wait Time: ${Math.round(stats.patients.avg_wait_mins)}m`}
        />
        <StatCard
          label="Low Stock Medicines"
          value={stats.inventory.total}
          colorClass={stats.inventory.critical > 0 ? 'text-[var(--accent-critical)]' : 'text-amber-500'}
          icon={<Pill size={20} />}
          subtext={`${stats.inventory.critical} items running severely critical`}
        />
        <StatCard
          label="Active Bed Occupancy"
          value={stats.beds.total > 0 ? `${Math.round((stats.beds.occupied / stats.beds.total)*100)}%` : '0%'}
          colorClass="text-cyan-500"
          icon={<Bed size={20} />}
          subtext={`${stats.beds.total - stats.beds.occupied} district beds remaining`}
        />
        <StatCard
          label="Doctor Staffing Level"
          value={stats.attendance.total > 0 ? `${Math.round((stats.attendance.present / stats.attendance.total)*100)}%` : '0%'}
          colorClass="text-emerald-500"
          icon={<UserCheck size={20} />}
          subtext={`${stats.attendance.present} of ${stats.attendance.total} doctors present`}
        />
      </div>

      {/* Main Core section: Map and Alerts sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Mapping grid */}
        <div className="lg:col-span-3 h-[450px] w-full">
          <DistrictMap />
        </div>

        {/* Live alerts ticker on the side */}
        <GlassCard className="p-5 flex flex-col justify-between" hover={false}>
          <div>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
              <ShieldAlert size={16} className="text-red-500" />
              Live Alerts Stream
            </h3>
            <p className="text-[10px] text-[var(--text-secondary)] mb-4">Urgent alerts dispatched in past 24 hours.</p>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {alerts.length === 0 ? (
                <p className="text-center text-xs text-[var(--text-secondary)] py-8 font-medium">District is quiet. No active alerts.</p>
              ) : (
                alerts.map((al) => (
                  <div key={al.id} className="p-2.5 rounded-xl glass border border-white/5 space-y-1">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-[11px] text-[var(--text-primary)] leading-tight truncate max-w-[70%]">{al.title}</span>
                      <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded ${al.severity === 'Critical' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                        {al.severity}
                      </span>
                    </div>
                    <p className="text-[10px] text-[var(--text-secondary)] leading-snug">{al.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
          
          <a href="/dashboard/alerts" className="text-center text-xs font-semibold text-[var(--accent-primary)] hover:underline mt-4">
            View All Dispatched Alerts
          </a>
        </GlassCard>
      </div>

      {/* Bottom Core section: AI Recommendation Actions */}
      <GlassCard className="p-5" hover={false}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-[var(--accent-primary)] animate-pulse" />
            <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">Pending AI Supply-Chain Interventions</h3>
          </div>
          <a href="/dashboard/decisions" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
            Manage Decision Engine
          </a>
        </div>

        {actions.length === 0 ? (
          <p className="text-center text-xs py-8 text-[var(--text-secondary)] font-medium">Optimization is optimal. No action cards flagged.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {actions.map((card) => {
              const payload = JSON.parse(card.payload);
              return (
                <div key={card.id} className="p-4 rounded-2xl glass border border-white/5 flex flex-col justify-between gap-3 relative overflow-hidden backdrop-blur-md">
                  <div>
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] uppercase font-bold tracking-wider text-[var(--accent-primary)]">{card.action_type}</span>
                      <span className="text-[9px] font-mono text-[var(--text-secondary)]">ID: #{card.id}</span>
                    </div>
                    <h4 className="font-heading text-xs font-bold text-[var(--text-primary)] mt-1.5 leading-snug">{card.title}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-2 leading-relaxed">{card.description}</p>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2.5 border-t border-white/5">
                    <span className="text-[9px] text-[var(--text-secondary)]">Qty: <span className="font-bold text-[var(--text-primary)]">{payload.quantity || payload.duration}</span></span>
                    <button
                      onClick={() => approveAction(card.id)}
                      className="btn btn-primary text-[10px] py-1 px-2.5 rounded-lg flex items-center gap-1 font-semibold"
                    >
                      Authorize
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
export const dynamic = 'force-dynamic';
