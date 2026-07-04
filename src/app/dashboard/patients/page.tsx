'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, StatCard } from '@/components/ui/GlassCard';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { TrendingUp, Users, Clock, FileSpreadsheet, RefreshCw } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface DailyVisit {
  visit_date: string;
  total: number;
  op: number;
  ip: number;
}

interface DeptVisit {
  department: string;
  count: number;
  avg_wait_mins: number;
}

interface HourlyVisit {
  hour: string;
  count: number;
}

interface Facility {
  id: number;
  name: string;
}

export default function PatientsPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedFacility, setSelectedFacility] = useState('');
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week');
  const [loading, setLoading] = useState(true);

  // Aggregated data
  const [todayStats, setTodayStats] = useState({ total: 0, op: 0, ip: 0, avg_wait_mins: 0 });
  const [dailyHistory, setDailyHistory] = useState<DailyVisit[]>([]);
  const [deptStats, setDeptStats] = useState<DeptVisit[]>([]);
  const [hourlyStats, setHourlyStats] = useState<HourlyVisit[]>([]);

  const fetchFootfall = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (selectedFacility) q.append('facilityId', selectedFacility);
      q.append('period', period);

      const res = await fetch(`/api/patients?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTodayStats(data.today || { total: 0, op: 0, ip: 0, avg_wait_mins: 0 });
        setDailyHistory(data.daily || []);
        setDeptStats(data.byDept || []);
        
        // Heatmap: populate all 24 hours
        const filledHourly = Array.from({ length: 24 }, (_, i) => {
          const hrStr = String(i).padStart(2, '0');
          const match = (data.hourly || []).find((h: HourlyVisit) => h.hour === hrStr);
          return { hour: `${hrStr}:00`, count: match ? match.count : 0 };
        });
        setHourlyStats(filledHourly);
      }
    } catch {
      toast.error('Could not fetch patient metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFootfall();
    
    // Load facilities
    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, [selectedFacility, period]);

  // Heatmap helper: returns opacity matching visit counts
  const getCellColor = (count: number) => {
    if (count === 0) return 'rgba(255, 255, 255, 0.05)';
    if (count < 5) return 'rgba(46, 134, 171, 0.25)'; // Light Blue
    if (count < 15) return 'rgba(46, 134, 171, 0.55)'; // Med Blue
    return 'rgba(46, 134, 171, 0.9)'; // Deep primary teal-blue
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <SectionHeader
        title="Patient Footfall & Timings"
        subtitle="Real-time patient attendance diagnostics, OP/IP splits, clinic wait times, and emergency heatmaps."
        actions={
          <div className="flex gap-2">
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="">All District Facilities</option>
              {facilities.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>

            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="day">Today Only</option>
              <option value="week">Past 7 Days</option>
              <option value="month">Past 30 Days</option>
            </select>

            <button onClick={fetchFootfall} className="btn btn-glass btn-sm">
              <RefreshCw size={15} />
            </button>
          </div>
        }
      />

      {/* Top counters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Visits Today"
          value={todayStats.total}
          icon={<Users size={20} />}
          subtext="Total registrations logged"
        />
        <StatCard
          label="Outpatient (OP)"
          value={todayStats.op || 0}
          icon={<TrendingUp size={20} />}
          colorClass="text-emerald-500"
          subtext="OP department consultations"
        />
        <StatCard
          label="Inpatient (IP)"
          value={todayStats.ip || 0}
          colorClass="text-cyan-500"
          icon={<FileSpreadsheet size={20} />}
          subtext="Ward admissions logged"
        />
        <StatCard
          label="Avg Patient Wait Time"
          value={`${Math.round(todayStats.avg_wait_mins || 0)} mins`}
          icon={<Clock size={20} />}
          colorClass={todayStats.avg_wait_mins > 40 ? 'text-[var(--accent-critical)]' : 'text-[var(--accent-primary)]'}
          subtext="Registration to consult out"
        />
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Footfall chart trend */}
        <GlassCard className="lg:col-span-2 p-5" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-4">Patient Registrations Trend</h3>
          <div className="h-72 w-full text-xs">
            {loading ? (
              <div className="h-full flex items-center justify-center">Loading trend data...</div>
            ) : dailyHistory.length === 0 ? (
              <div className="h-full flex items-center justify-center">No trend history available.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyHistory}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                  <XAxis dataKey="visit_date" stroke="var(--text-secondary)" />
                  <YAxis stroke="var(--text-secondary)" />
                  <Tooltip contentStyle={{ background: 'var(--glass-bg-strong)', border: '1px solid var(--glass-border)' }} />
                  <Area type="monotone" dataKey="total" stroke="var(--accent-primary)" fillOpacity={1} fill="url(#colorTotal)" name="Total Patients" />
                  <Area type="monotone" dataKey="op" stroke="#10B981" fill="none" name="OP Cases" />
                  <Area type="monotone" dataKey="ip" stroke="#06B6D4" fill="none" name="IP Cases" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </GlassCard>

        {/* Dept waiting times */}
        <GlassCard className="p-5" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-4">Departmental Performance</h3>
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-center text-sm py-8 text-[var(--text-secondary)]">Loading departments...</p>
            ) : deptStats.length === 0 ? (
              <p className="text-center text-sm py-8 text-[var(--text-secondary)]">No departmental stats recorded.</p>
            ) : (
              deptStats.map((d, index) => (
                <div key={index} className="flex flex-col gap-1.5 p-2 rounded-xl glass border border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{d.department}</span>
                    <span className="text-[10px] text-[var(--text-secondary)]">{d.count} patients</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Consult Wait-time:</span>
                    <span className={`font-bold font-data ${d.avg_wait_mins > 45 ? 'text-[var(--accent-critical)]' : 'text-emerald-500'}`}>
                      {Math.round(d.avg_wait_mins)} mins
                    </span>
                  </div>
                  <div className="w-full bg-white/5 rounded-full h-1.5">
                    <div
                      className={`h-1.5 rounded-full ${d.avg_wait_mins > 45 ? 'bg-[var(--accent-critical)]' : 'bg-[var(--accent-primary)]'}`}
                      style={{ width: `${Math.min(100, (d.avg_wait_mins / 90) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>

      {/* Hourly heatmap */}
      <GlassCard className="p-5" hover={false}>
        <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-2">Hourly Patient Load Heatmap</h3>
        <p className="text-xs text-[var(--text-secondary)] mb-4">Analyzes peak registry hours matching patient check-ins over today's operation cycle.</p>
        
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2">
          {hourlyStats.map((h, i) => (
            <div
              key={i}
              className="p-3 text-center border rounded-xl heatmap-cell flex flex-col items-center justify-between gap-1"
              style={{
                backgroundColor: getCellColor(h.count),
                borderColor: h.count > 0 ? 'rgba(255, 255, 255, 0.15)' : 'var(--glass-border)'
              }}
              title={`${h.count} check-ins at ${h.hour}`}
            >
              <span className="text-[10px] font-medium text-[var(--text-secondary)]">{h.hour}</span>
              <span className="text-sm font-bold text-[var(--text-primary)]">{h.count}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-4 mt-4 text-[10px] text-[var(--text-secondary)] font-medium">
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }} /> 0 check-ins</div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(46, 134, 171, 0.25)' }} /> Low (&lt;5)</div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(46, 134, 171, 0.55)' }} /> Moderate</div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(46, 134, 171, 0.9)' }} /> Peak (&gt;15)</div>
        </div>
      </GlassCard>
    </div>
  );
}
export const dynamic = 'force-dynamic';
