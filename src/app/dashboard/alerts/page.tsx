'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, SeverityBadge, StatusBadge } from '@/components/ui/GlassCard';
import { RefreshCw, BellRing, Smartphone, AlertOctagon, Send } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Alert {
  id: number;
  alert_type: string;
  severity: 'Critical' | 'Warning' | 'Info';
  title: string;
  message: string;
  facility_id?: number | null;
  facility_name?: string | null;
  target_role?: string | null;
  status: 'Active' | 'Acknowledged' | 'Dismissed';
  created_at: string;
}

interface SMSLog {
  id: number;
  alert_id: number;
  alert_title: string;
  recipient_role: string;
  recipient_name: string;
  message: string;
  status: string;
  sent_at: string;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [smsLogs, setSmsLogs] = useState<SMSLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'Active' | 'Acknowledged'>('Active');

  // Trigger Mock states
  const [triggerForm, setTriggerForm] = useState({
    alert_type: 'OutbreakDetection',
    severity: 'Critical',
    title: '',
    message: '',
  });

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/alerts?status=${tab}`);
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
        if (data.smsLogs) setSmsLogs(data.smsLogs);
      }
    } catch {
      toast.error('Failed to load alert indices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [tab]);

  const handleResolveAlert = async (alertId: number, action: 'Acknowledge' | 'Dismiss') => {
    try {
      const res = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId, action }),
      });
      if (res.ok) {
        toast.success(`Alert marked as ${action === 'Acknowledge' ? 'acknowledged' : 'dismissed'}`);
        fetchAlerts();
      } else {
        toast.error('Failed to update alert');
      }
    } catch {
       toast.error('Network Error adjusting alert status');
    }
  };

  const handleManualTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!triggerForm.title || !triggerForm.message) {
      toast.error('Title and message are required');
      return;
    }

    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(triggerForm),
      });

      if (res.ok) {
        toast.success('Alert triggered and SMS dispatched successfully');
        setTriggerForm({ alert_type: 'OutbreakDetection', severity: 'Critical', title: '', message: '' });
        fetchAlerts();
      } else {
         toast.error('Failed to dispatch alert');
      }
    } catch {
      toast.error('Error dispatching alert');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <Toaster position="top-right" />
      <SectionHeader
        title="District Alert Center"
        subtitle="Critical system outage triggers, outbreak anomalies indicators, and simulated mobile SMS alert logs."
        actions={
          <div className="flex gap-2">
            <button onClick={() => setTab('Active')} className={`btn btn-sm ${tab === 'Active' ? 'btn-primary' : 'btn-glass'}`}>Active Alerts</button>
            <button onClick={() => setTab('Acknowledged')} className={`btn btn-sm ${tab === 'Acknowledged' ? 'btn-glass text-[var(--accent-info)]' : 'btn-glass'}`}>Acknowledged Logs</button>
            <button onClick={fetchAlerts} className="btn btn-glass btn-sm"><RefreshCw size={15} /></button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Alert notifications */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5 mb-2">
            <BellRing size={16} className="text-red-500" /> Dispatched Notifications ({alerts.length})
          </h3>

          {loading ? (
            <p className="text-center text-xs py-12 text-[var(--text-secondary)]">Reading alert registers...</p>
          ) : alerts.length === 0 ? (
            <p className="text-center text-xs py-12 text-[var(--text-secondary)]">No alert indicators active currently.</p>
          ) : (
            alerts.map((al) => (
              <GlassCard key={al.id} className="p-4 flex flex-col gap-2.5 card-enter" hover={true}>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[var(--text-secondary)] block">
                      {al.alert_type} · ID: #{al.id}
                    </span>
                    <h4 className="font-heading text-sm font-bold text-[var(--text-primary)] mt-1">{al.title}</h4>
                    <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 block">Target: {al.facility_name || 'District Admin'} {al.target_role ? `(${al.target_role})` : ''}</span>
                  </div>
                  <SeverityBadge severity={al.severity as any} />
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {al.message}
                </p>

                {tab === 'Active' && (
                  <div className="pt-2 border-t border-[var(--glass-border)] flex justify-end gap-2 text-xs">
                    <button
                      onClick={() => handleResolveAlert(al.id, 'Dismiss')}
                      className="btn btn-glass btn-sm py-1 font-medium"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleResolveAlert(al.id, 'Acknowledge')}
                      className="btn btn-primary btn-sm py-1 font-semibold"
                    >
                      Acknowledge
                    </button>
                  </div>
                )}
              </GlassCard>
            ))
          )}
        </div>

        {/* SMS dispatch simulated list */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Dispatch Logs */}
          <GlassCard className="p-5 flex flex-col h-[280px]" hover={false}>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
              <Smartphone size={16} className="text-blue-400" /> Simulated Mobile SMS Log
            </h3>
            <p className="text-[10px] text-[var(--text-secondary)] mb-3">Logs dispatch status of critical SMS notices delivered to officers' phones.</p>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-[11px] text-[var(--text-secondary)]">
              {smsLogs.length === 0 ? (
                <p className="text-center text-[var(--text-secondary)] py-8 font-medium">No SMS messages logs dispatched yet.</p>
              ) : (
                smsLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg glass border border-white/5 space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-[var(--text-primary)]">{log.recipient_name}</span>
                      <span className="text-[9px] font-mono">{log.sent_at}</span>
                    </div>
                    <p className="italic text-[var(--text-secondary)]">"{log.message}"</p>
                    <div className="flex justify-between items-center text-[9px] pt-1 border-t border-white/5 opacity-80">
                      <span>Recipient Role: {log.recipient_role}</span>
                      <span className="text-green-500 font-semibold">{log.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>

          {/* Manual Trigger form */}
          <GlassCard className="p-5" hover={false}>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-3 flex items-center gap-1.5">
              <AlertOctagon size={16} className="text-purple-500" /> Trigger System Drill Alert
            </h3>

            <form onSubmit={handleManualTrigger} className="space-y-3.5 text-xs text-left">
              <div>
                <label className="form-label">Alert Type</label>
                <select
                  value={triggerForm.alert_type}
                  onChange={(e) => setTriggerForm({ ...triggerForm, alert_type: e.target.value })}
                  className="form-input text-xs"
                >
                  <option value="OutbreakDetection">Outbreak Epidemic Detection</option>
                  <option value="StockoutWarning">Pharmacy Stockout Surge</option>
                  <option value="StaffingAlert">Staffing Attendance Shortage</option>
                  <option value="EquipmentFailure">Laboratory equipment Breakdowns</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Severity Level</label>
                  <select
                    value={triggerForm.severity}
                    onChange={(e) => setTriggerForm({ ...triggerForm, severity: e.target.value })}
                    className="form-input text-xs"
                  >
                    <option value="Critical">Critical (Dispatches SMS)</option>
                    <option value="Warning">Warning</option>
                    <option value="Info">Info</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Title Header</label>
                  <input
                    type="text"
                    value={triggerForm.title}
                    onChange={(e) => setTriggerForm({ ...triggerForm, title: e.target.value })}
                    placeholder="e.g. Oxygen PSI Low"
                    className="form-input text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Message Details</label>
                <textarea
                  value={triggerForm.message}
                  onChange={(e) => setTriggerForm({ ...triggerForm, message: e.target.value })}
                  placeholder="Detail parameters or instruction codes here..."
                  className="form-input text-xs h-16 resize-none"
                  required
                />
              </div>

              <button type="submit" className="w-full btn btn-primary py-2 text-xs font-semibold flex items-center justify-center gap-1">
                <Send size={12} /> Dispatch Drill Notification
              </button>
            </form>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
export const dynamic = 'force-dynamic';
