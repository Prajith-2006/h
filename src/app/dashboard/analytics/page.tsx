'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard, SeverityBadge } from '@/components/ui/GlassCard';
import { BrainCircuit, RefreshCw, BarChart2, Eye, ShieldAlert, Sparkles } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface AIOutput {
  type: string;
  severity: 'Info' | 'Warning' | 'Critical';
  facilityId: number;
  facilityName: string;
  title: string;
  explanation: string;
  data: Record<string, any>;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [aiData, setAiData] = useState<AIOutput[]>([]);
  const [generatedAt, setGeneratedAt] = useState('');

  const loadAIAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const data = await res.json();
        setAiData(data.results || []);
        setGeneratedAt(data.generatedAt || '');
      }
    } catch {
      toast.error('Failed to run AI optimizer checks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAIAnalytics();
  }, []);

  return (
    <div className="space-y-6 font-sans">
      <Toaster position="top-right" />
      <SectionHeader
        title="AI Optimization & Diagnostics"
        subtitle="Live automated checks matching stockouts, epidemiology case surges, resource logistics, and wait time anomalies."
        actions={
          <button onClick={loadAIAnalytics} className="btn btn-primary btn-sm flex items-center gap-1.5">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Run AI Optimizations
          </button>
        }
      />

      {/* Top Banner and Timestamp */}
      <GlassCard className="p-5 flex items-center justify-between bg-gradient-to-r from-teal-500/10 via-purple-500/5 to-transparent border border-teal-500/20" hover={false}>
        <div className="flex items-center gap-3">
          <div className="p-3 bg-[var(--accent-primary)] text-white rounded-2xl animate-pulse">
            <BrainCircuit size={24} />
          </div>
          <div>
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">Copilot Optimization Engines</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">Scans database snapshots periodically. Actions generated flow to the Decision Engine.</p>
          </div>
        </div>
        {generatedAt && (
          <span className="text-[10px] text-[var(--text-secondary)] font-mono">
            Analyzed: {new Date(generatedAt).toLocaleTimeString()}
          </span>
        )}
      </GlassCard>

      {/* AI Insights Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core findings list */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-2 flex items-center gap-1.5">
            <Sparkles size={16} className="text-cyan-500" /> Explainable Optimization Findings ({aiData.length})
          </h3>
          
          {loading ? (
            <p className="text-center text-xs py-12 text-[var(--text-secondary)]">Running predictive checks index...</p>
          ) : aiData.length === 0 ? (
            <p className="text-center text-xs py-12 text-[var(--text-secondary)]">No anomalies or recommendations flagged.</p>
          ) : (
            aiData.map((d, index) => (
              <GlassCard key={index} className="p-4 flex flex-col gap-2.5 card-enter" hover={true}>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--accent-primary)] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                      {d.type.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                    <h4 className="font-heading text-sm font-bold text-[var(--text-primary)] mt-1.5">{d.title}</h4>
                    <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 block">{d.facilityName}</span>
                  </div>
                  <SeverityBadge severity={d.severity} />
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed italic pr-2">
                  " {d.explanation} "
                </p>

                {/* Technical data block */}
                {d.data && (
                  <div className="mt-2 bg-black/10 rounded-xl p-3 text-[10px] font-mono grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-[var(--text-secondary)] border border-white/5">
                    {Object.entries(d.data).map(([key, val]) => (
                      <div key={key} className="truncate">
                        <span className="opacity-60">{key}:</span> <span className="text-[var(--text-primary)] font-bold">{String(val)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            ))
          )}
        </div>

        {/* AI Performance Score Rankings */}
        <div>
          <GlassCard className="p-5 flex flex-col h-[560px]" hover={false}>
            <h3 className="font-heading text-sm font-bold text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
              <BarChart2 size={16} className="text-emerald-500" /> Composite Hospital Scores
            </h3>
            <p className="text-[10px] text-[var(--text-secondary)] mb-4">Rankings adjusted for wait times, supply chain buffers, and staff counts.</p>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {loading ? (
                <p className="text-center text-xs text-[var(--text-secondary)] py-12">Calculating weights...</p>
              ) : (
                // Retrieve facility rankings from ranking data output
                (aiData.find(d => d.type === 'FacilityRanking')?.data?.ranking || []).map((rank: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-xl glass border border-white/5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[var(--text-primary)] truncate max-w-[70%]">
                        #{idx+1} {rank.facilityName}
                      </span>
                      <span className={`font-data text-xs font-extrabold ${rank.score > 80 ? 'text-emerald-500' : rank.score > 60 ? 'text-yellow-500' : 'text-red-500'}`}>
                        {rank.score} / 100
                      </span>
                    </div>

                    {/* Breakdown progression bars */}
                    <div className="grid grid-cols-2 gap-2 text-[9px] text-[var(--text-secondary)] pt-1 border-t border-white/5 font-mono">
                      <div>Stock: <span className="font-bold text-[var(--text-primary)]">{rank.breakdown.stockScore}</span></div>
                      <div>Staff: <span className="font-bold text-[var(--text-primary)]">{rank.breakdown.attendanceScore}</span></div>
                      <div>Wait time: <span className="font-bold text-[var(--text-primary)]">{rank.breakdown.waitTimeScore}</span></div>
                      <div>Assays: <span className="font-bold text-[var(--text-primary)]">{rank.breakdown.equipmentScore}</span></div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
export const dynamic = 'force-dynamic';
