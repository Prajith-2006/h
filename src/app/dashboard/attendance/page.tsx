'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, StatusBadge, StatCard } from '@/components/ui/GlassCard';
import { RefreshCw, UserCheck, UserX, Calendar, ClipboardCheck } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Doctor {
  id: number;
  name: string;
  specialty: string;
  facility_id: number;
  facility_name: string;
  status: 'Present' | 'Absent' | 'OnLeave' | 'WFH' | null;
  shift: 'Morning' | 'Evening' | 'Night' | null;
  record_id?: number | null;
}

interface LeaveRequest {
  id: number;
  doctor_id: number;
  doctor_name: string;
  specialty: string;
  facility_name: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

interface AttendanceHistory {
  date: string;
  present: number;
  total: number;
}

export default function AttendancePage() {
  const [facilities, setFacilities] = useState<{ id: number; name: string }[]>([]);
  const [selectedFacility, setSelectedFacility] = useState('');
  const [roster, setRoster] = useState<Doctor[]>([]);
  const [history, setHistory] = useState<AttendanceHistory[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Leave Dialog states
  const [showApplyLeave, setShowApplyLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    doctor_id: '',
    from_date: '',
    to_date: '',
    reason: '',
  });

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (selectedFacility) q.append('facilityId', selectedFacility);

      const res = await fetch(`/api/attendance?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setRoster(data.roster || []);
        setHistory(data.history || []);
        setLeaveRequests(data.leaveRequests || []);
      }
    } catch {
      toast.error('Could not load attendance logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();

    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, [selectedFacility]);

  const markAttendance = async (docId: number, status: 'Present' | 'Absent' | 'OnLeave' | 'WFH', shift: string = 'Morning') => {
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark',
          doctor_id: docId,
          facility_id: roster.find(d => d.id === docId)?.facility_id,
          date: new Date().toISOString().split('T')[0],
          status,
          shift,
        }),
      });

      if (res.ok) {
        toast.success('Roster attendance logged');
        fetchAttendance();
      } else {
        toast.error('Failed to log attendance');
      }
    } catch {
      toast.error('Network error during roster post');
    }
  };

  const handleReviewLeave = async (leaveId: number, status: 'Approved' | 'Rejected') => {
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leave_review',
          leave_id: leaveId,
          status,
        }),
      });

      if (res.ok) {
        toast.success(`Leave request ${status.toLowerCase()}`);
        fetchAttendance();
      } else {
        toast.error('Review failed');
      }
    } catch {
      toast.error('Network error reviewing leave');
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.doctor_id || !leaveForm.from_date || !leaveForm.to_date) {
      toast.error('Please input dates and select doctor');
      return;
    }

    try {
      const selectedDoc = roster.find(d => d.id === Number(leaveForm.doctor_id));
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leave_request',
          doctor_id: Number(leaveForm.doctor_id),
          facility_id: selectedDoc?.facility_id,
          from_date: leaveForm.from_date,
          to_date: leaveForm.to_date,
          reason: leaveForm.reason
        }),
      });

      if (res.ok) {
        toast.success('Leave request submitted to MO/Admin Queue');
        setShowApplyLeave(false);
        setLeaveForm({ doctor_id: '', from_date: '', to_date: '', reason: '' });
        fetchAttendance();
      } else {
        toast.error('Request failed');
      }
    } catch {
      toast.error('Error submitting leave request');
    }
  };

  const totalPresentToday = roster.filter(d => d.status === 'Present').length;

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <SectionHeader
        title="Doctor Attendance & Roster"
        subtitle="Manage daily shifts, mark doctor status sheets, review absence trends, and authorize leaves."
        actions={
          <div className="flex gap-2">
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              className="form-input py-1.5 text-xs rounded-xl"
            >
              <option value="">All Facilities</option>
              {facilities.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>

            <button onClick={() => setShowApplyLeave(true)} className="btn btn-primary btn-sm flex items-center gap-1">
              Apply Leave
            </button>

            <button onClick={fetchAttendance} className="btn btn-glass btn-sm">
              <RefreshCw size={15} />
            </button>
          </div>
        }
      />

      {/* Roster lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's schedule roster */}
        <GlassCard className="lg:col-span-2 p-5" hover={false}>
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-4">Daily Roster Checklist</h3>

          {loading ? (
            <p className="text-center text-sm py-12 text-[var(--text-secondary)]">Loading roster sheets...</p>
          ) : roster.length === 0 ? (
            <p className="text-center text-sm py-12 text-[var(--text-secondary)]">No doctor details cataloged.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Doctor</th>
                    <th>Facility / Specialty</th>
                    <th>Status Today</th>
                    <th>Mark Shift Status</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((d) => (
                    <tr key={d.id} className="card-enter">
                      <td>
                        <div className="font-semibold text-[var(--text-primary)]">{d.name}</div>
                        <div className="text-[10px] text-[var(--text-secondary)]">ID: #{d.id}</div>
                      </td>
                      <td className="text-xs">
                        <div className="font-medium">{d.specialty}</div>
                        <div className="text-[10px] text-[var(--text-secondary)]">{d.facility_name}</div>
                      </td>
                      <td>
                        <StatusBadge status={d.status || 'Pending'} icon={d.status === 'Present' ? <UserCheck size={11} /> : d.status === 'Absent' ? <UserX size={11} /> : null} />
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button
                            onClick={() => markAttendance(d.id, 'Present')}
                            className={`btn btn-sm py-1 text-[10px] ${d.status === 'Present' ? 'btn-success' : 'btn-glass'}`}
                          >
                            P
                          </button>
                          <button
                            onClick={() => markAttendance(d.id, 'Absent')}
                            className={`btn btn-sm py-1 text-[10px] ${d.status === 'Absent' ? 'btn-critical' : 'btn-glass'}`}
                          >
                            A
                          </button>
                          <button
                            onClick={() => markAttendance(d.id, 'OnLeave')}
                            className={`btn btn-sm py-1 text-[10px] ${d.status === 'OnLeave' ? 'btn-warning text-black' : 'btn-glass'}`}
                          >
                            L
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Leave approval queue panel */}
        <div className="flex flex-col gap-6">
          <GlassCard className="p-5" hover={false}>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-3 flex items-center gap-1.5">
              <ClipboardCheck size={16} className="text-purple-500" />
              Pending Leaves ({leaveRequests.length})
            </h3>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 text-xs">
              {leaveRequests.length === 0 ? (
                <p className="text-center text-[var(--text-secondary)] py-8">Approval queue is empty.</p>
              ) : (
                leaveRequests.map((l) => (
                  <div key={l.id} className="p-3 rounded-xl glass border border-white/5 space-y-2">
                    <div>
                      <span className="font-bold text-[var(--text-primary)]">{l.doctor_name}</span>
                      <span className="text-[10px] text-[var(--text-secondary)] block">{l.specialty} · {l.facility_name}</span>
                    </div>
                    <div className="bg-black/10 p-2 rounded text-[11px] space-y-1">
                      <div><span className="text-[var(--text-secondary)] font-medium">Dates:</span> {l.from_date} to {l.to_date}</div>
                      <div><span className="text-[var(--text-secondary)] font-medium">Reason:</span> "{l.reason || 'N/A'}"</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleReviewLeave(l.id, 'Approved')}
                        className="btn btn-success btn-sm flex-1 py-1 text-[10px]"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleReviewLeave(l.id, 'Rejected')}
                        className="btn btn-critical btn-sm flex-1 py-1 text-[10px]"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>

          {/* History tracker */}
          <GlassCard className="p-5" hover={false}>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-3 flex items-center gap-1.5">
              <Calendar size={16} className="text-cyan-500" />
              7-Day Staffing Level Summary
            </h3>
            <div className="space-y-2 text-xs">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between p-2 glass border border-white/5 rounded-lg">
                  <span className="font-medium text-[var(--text-secondary)]">{h.date}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-20 bg-white/5 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-emerald-500 h-full" style={{ width: `${(h.present / Math.max(h.total, 1)) * 100}%` }} />
                    </div>
                    <span className="font-bold font-data text-[var(--text-primary)]">{h.present}/{h.total} Present</span>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Apply Leave modal */}
      {showApplyLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <GlassCard className="w-full max-w-sm p-6 glass-strong" hover={false}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)] mb-4">
              <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">Submit Leave Request</h3>
              <button onClick={() => setShowApplyLeave(false)} className="text-[var(--text-secondary)] hover:text-white">✕</button>
            </div>
            
            <form onSubmit={handleApplyLeave} className="space-y-4 text-left">
              <div>
                <label className="form-label">Doctor *</label>
                <select
                  value={leaveForm.doctor_id}
                  onChange={(e) => setLeaveForm({ ...leaveForm, doctor_id: e.target.value })}
                  className="form-input"
                  required
                >
                  <option value="">Select Doctor</option>
                  {roster.map(d => (
                    <option key={d.id} value={d.id}>{d.name} ({d.specialty})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">From Date *</label>
                  <input
                    type="date"
                    value={leaveForm.from_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, from_date: e.target.value })}
                    className="form-input text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">To Date *</label>
                  <input
                    type="date"
                    value={leaveForm.to_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, to_date: e.target.value })}
                    className="form-input text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Reason</label>
                <textarea
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="Medical, personal, training..."
                  className="form-input text-xs h-16 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowApplyLeave(false)} className="btn btn-glass btn-sm">Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Submit Request</button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
export const dynamic = 'force-dynamic';
