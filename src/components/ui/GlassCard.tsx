'use client';

import React from 'react';
import { clsx } from 'clsx';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  strong?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  role?: string;
  ariaLabel?: string;
}

export function GlassCard({
  children,
  className,
  hover = true,
  strong = false,
  onClick,
  style,
  role,
  ariaLabel,
}: GlassCardProps) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={clsx(
        strong ? 'glass-strong' : 'glass-card',
        hover && 'card-enter',
        onClick && 'glass-card-interactive',
        className
      )}
      onClick={onClick}
      style={style}
      role={role}
      aria-label={ariaLabel}
    >
      {children}
    </Tag>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  subtext?: string;
  colorClass?: string;
  className?: string;
}

export function StatCard({ label, value, icon, badge, subtext, colorClass = 'text-[var(--accent-primary)]', className }: StatCardProps) {
  return (
    <GlassCard className={clsx('p-5 flex flex-col gap-3', className)}>
      <div className="flex items-start justify-between">
        <div className={clsx('p-2.5 rounded-xl glass', colorClass)}>
          {icon}
        </div>
        {badge}
      </div>
      <div>
        <div className={clsx('stat-value font-heading', colorClass)}>{value}</div>
        <div className="text-sm font-medium text-[var(--text-secondary)] mt-1">{label}</div>
        {subtext && <div className="text-xs text-[var(--text-secondary)] mt-0.5 opacity-70">{subtext}</div>}
      </div>
    </GlassCard>
  );
}

interface StatusBadgeProps {
  status: string;
  icon?: React.ReactNode;
  pulse?: boolean;
}

export function StatusBadge({ status, icon, pulse }: StatusBadgeProps) {
  const classes: Record<string, string> = {
    Available:    'badge badge-success',
    Operational:  'badge badge-success',
    Present:      'badge badge-success',
    Approved:     'badge badge-success',
    Active:       'badge badge-success',
    Occupied:     'badge badge-critical',
    Down:         'badge badge-critical',
    Absent:       'badge badge-critical',
    Critical:     'badge badge-critical',
    Reserved:     'badge badge-warning',
    Maintenance:  'badge badge-warning',
    OnLeave:      'badge badge-warning',
    Warning:      'badge badge-warning',
    Pending:      'badge badge-neutral',
    Dismissed:    'badge badge-neutral',
    Info:         'badge badge-info',
    Acknowledged: 'badge badge-info',
  };

  return (
    <span className={clsx(classes[status] || 'badge badge-neutral', pulse && 'badge-pulse')}>
      {icon}
      {status}
    </span>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function SectionHeader({ title, subtitle, actions }: SectionHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--text-secondary)] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}

interface SeverityBadgeProps {
  severity: 'Info' | 'Warning' | 'Critical';
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  const icons = { Critical: '🔴', Warning: '🟡', Info: '🔵' };
  const classes = { Critical: 'badge badge-critical badge-pulse', Warning: 'badge badge-warning', Info: 'badge badge-info' };
  return (
    <span className={classes[severity]}>
      {icons[severity]} {severity}
    </span>
  );
}
