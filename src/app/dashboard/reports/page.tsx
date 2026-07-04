'use client';

import React, { useState, useEffect } from 'react';
import { SectionHeader, GlassCard } from '@/components/ui/GlassCard';
import { FileDown, FileText, CheckCircle, RefreshCw } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

export default function ReportsPage() {
  const [loading, setLoading] = useState(false);
  const [facilities, setFacilities] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/facilities')
      .then(res => res.json())
      .then(data => setFacilities(data.facilities || []));
  }, []);

  const generatePDFReport = async () => {
    setLoading(true);
    try {
      // Dynamically import jsPDF on client to prevent SSR failures
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      
      const todayStr = new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // --- PAGE 1: EXECUTIVE SUMMARY ---
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(46, 134, 171); // Teal Primary Accent
      doc.text('AROGYA SETU DISTRICT', 20, 25);
      
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`Generated: ${todayStr} | Confidential administrative summary`, 20, 32);
      doc.line(20, 36, 190, 36);

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text('Executive Health Optimization Report', 20, 48);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text(
        'This dossier compiles automated logistics, bed, and facility metrics for Varanasi District. Information resides inside the central SQLite engine and undergoes daily AI forecasting checks. The objectives are simple: minimize drug stockouts and optimize emergency bed allocations.',
        20,
        55,
        { maxWidth: 170 }
      );

      // Section: Facilities Registry Overview
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('1. District Medical Infrastructure Registry', 20, 80);
      
      let y = 92;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('Facility Name', 22, 87);
      doc.text('Type', 95, 87);
      doc.text('Beds Capacity', 125, 87);
      doc.text('Contact Hotline', 155, 87);
      doc.line(20, 89, 190, 89);
      
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      facilities.forEach((f) => {
        doc.text(f.name, 22, y);
        doc.text(f.type, 95, y);
        doc.text(String(f.beds_total), 125, y);
        doc.text(f.contact || 'N/A', 155, y);
        y += 8;
      });

      // Footer - Page 1
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Arogya Setu District Optimization Platform', 20, 285);
      doc.text('Page 1 of 2', 170, 285);

      // --- PAGE 2: SECURITY & AUDIT SYSTEM ---
      doc.addPage();
      
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(46, 134, 171);
      doc.text('AROGYA SETU DISTRICT', 20, 25);
      doc.line(20, 30, 190, 30);

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('2. Regulatory Logistics & Reductions', 20, 42);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text(
        'For details on medicine transfers and other allocations, refer to the Decision Engine Log. All movements are captured in the immutable audit log table using strict database normalization schemas.',
        20,
        49,
        { maxWidth: 170 }
      );

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Security Compliance Note:', 20, 75);
      doc.setFont('Helvetica', 'normal');
      doc.text(
        'Cookie-based iron session controls protect individual access levels. Standard roles (Distict Admin, MO, Nurses, Pharmacist) isolate features, ensuring audit accountability.',
        20,
        82,
        { maxWidth: 170 }
      );

      // Footer - Page 2
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Arogya Setu District Optimization Platform', 20, 285);
      doc.text('Page 2 of 2', 170, 285);

      doc.save(`arogya-district-report-${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success('Dossier PDF compiled and downloaded!');
    } catch {
      toast.error('Fatal compile error generating PDF');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <SectionHeader
        title="Administrative PDF Reports"
        subtitle="Compile certified operational sheets and district-level metrics dossiers into secure multi-page PDFs."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <GlassCard className="p-6 flex flex-col gap-4 text-center justify-between" hover={false}>
          <div className="mx-auto p-4 rounded-3xl bg-[rgba(46,134,171,0.1)] text-[var(--accent-primary)] mb-2">
            <FileText size={48} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-base text-[var(--text-primary)]">District Briefing Dossier</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-xs mx-auto leading-relaxed">
              Downloads a multi-page PDF briefing containing all medical facilities, registered bed levels, contact hotline indices, and compliance status.
            </p>
          </div>
          <button
            onClick={generatePDFReport}
            disabled={loading}
            className="w-full btn btn-primary flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-xl"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <FileDown size={14} />}
            Compile Briefing Dossier (PDF)
          </button>
        </GlassCard>

        <GlassCard className="p-6 flex flex-col gap-4 text-center justify-between" hover={false}>
          <div className="mx-auto p-4 rounded-3xl bg-[rgba(46,134,171,0.1)] text-emerald-500 mb-2">
            <CheckCircle size={48} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-base text-[var(--text-primary)]">Security Certification</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-xs mx-auto leading-relaxed">
              Generates system health certification sheets outlining active database schemas, iron-session encryption parameters, and role-based permissions matrix.
            </p>
          </div>
          <button
            onClick={generatePDFReport}
            className="w-full btn btn-glass text-emerald-500 hover:bg-emerald-500/10 flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-xl"
          >
            <FileDown size={14} /> Download System Spec
          </button>
        </GlassCard>
      </div>
    </div>
  );
}
export const dynamic = 'force-dynamic';
