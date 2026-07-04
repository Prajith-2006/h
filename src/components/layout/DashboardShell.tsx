'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { useI18n, LANGUAGE_OPTIONS, type Language } from '@/lib/i18n/context';
import {
  Monitor, Pill, Users, Bed, UserCheck, FlaskConical,
  Brain, Zap, Bell, FileBarChart, LogOut, Moon, Sun,
  Globe, ChevronDown, AlertTriangle, Menu, X
} from 'lucide-react';

const NAV_ICONS: Record<string, React.ReactNode> = {
  command:    <Monitor size={18} />,
  inventory:  <Pill size={18} />,
  patients:   <Users size={18} />,
  beds:       <Bed size={18} />,
  attendance: <UserCheck size={18} />,
  laboratory: <FlaskConical size={18} />,
  analytics:  <Brain size={18} />,
  decisions:  <Zap size={18} />,
  alerts:     <Bell size={18} />,
  reports:    <FileBarChart size={18} />,
};

interface NavItem {
  key: string;
  label: string;
  href: string;
}

interface User {
  name: string;
  role: string;
  facilityName: string | null;
}

interface DashboardShellProps {
  children: React.ReactNode;
  user: User;
  navItems: NavItem[];
}

export function DashboardShell({ children, user, navItems }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, setLang } = useI18n();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [alertCount, setAlertCount] = useState(0);
  const [showLang, setShowLang] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Theme management
  useEffect(() => {
    const stored = localStorage.getItem('arogya-theme') as 'light' | 'dark' | null;
    const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const t = stored || sys;
    setTheme(t);
    document.documentElement.setAttribute('data-theme', t);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('arogya-theme', next);
  };

  // Poll alert count
  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const res = await fetch('/api/alerts?status=Active&count=true');
        if (res.ok) {
          const data = await res.json();
          setAlertCount(data.count || 0);
        }
      } catch {}
    };
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  const roleLabels: Record<string, string> = {
    DISTRICT_ADMIN: 'District Admin',
    MEDICAL_OFFICER: 'Medical Officer',
    DOCTOR: 'Doctor',
    NURSE: 'Nurse',
    PHARMACIST: 'Pharmacist',
    LAB_TECHNICIAN: 'Lab Technician',
  };

  const SidebarContent = () => (
    <>
      <div className="nav-logo">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center text-white font-bold text-sm font-heading">A</div>
          <h1 className="font-heading text-base font-bold text-[var(--accent-primary)] leading-tight">Arogya Setu</h1>
        </div>
        <span className="text-xs text-[var(--text-secondary)]">One district. One view.</span>
      </div>

      {/* User info */}
      <div className="glass-card p-3 mb-2 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {user.name.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--text-primary)] truncate">{user.name}</div>
          <div className="text-xs text-[var(--text-secondary)] truncate">{roleLabels[user.role]}</div>
          {user.facilityName && (
            <div className="text-xs text-[var(--accent-primary)] truncate mt-0.5">{user.facilityName}</div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1 flex-1" aria-label="Main navigation">
        {navItems.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={clsx('nav-item', pathname === item.href && 'active')}
            aria-current={pathname === item.href ? 'page' : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            {NAV_ICONS[item.key]}
            <span>{(t(`nav.${item.key}`) !== `nav.${item.key}`) ? t(`nav.${item.key}`) : item.label}</span>
            {item.key === 'alerts' && alertCount > 0 && (
              <span className="ml-auto badge badge-critical text-xs px-1.5 py-0.5 rounded-full" aria-label={`${alertCount} active alerts`}>
                {alertCount}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {/* Bottom: Logout */}
      <button onClick={handleLogout} className="nav-item text-[var(--accent-critical)] hover:bg-red-500/10 mt-2">
        <LogOut size={18} />
        Sign Out
      </button>
    </>
  );

  return (
    <div className="app-layout relative z-1">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar glass-strong" aria-label="Sidebar navigation">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-72 glass-strong p-4 overflow-y-auto flex flex-col gap-2">
            <button onClick={() => setSidebarOpen(false)} className="self-end p-1 btn-glass btn btn-sm mb-2">
              <X size={18} />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Header */}
      <header className="app-header glass-strong" role="banner">
        <div className="flex items-center gap-3">
          <button
            className="btn btn-glass btn-sm md:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>
          <div className="hidden md:block">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              {user.facilityName || 'All Facilities'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Language Selector */}
          <div className="relative">
            <button
              className="btn btn-glass btn-sm flex items-center gap-1.5"
              onClick={() => setShowLang(!showLang)}
              aria-label="Select language"
              aria-expanded={showLang}
              aria-haspopup="listbox"
            >
              <Globe size={15} />
              <span className="hidden sm:inline">{LANGUAGE_OPTIONS.find(l => l.code === lang)?.nativeName}</span>
              <ChevronDown size={13} />
            </button>
            {showLang && (
              <div
                className="absolute right-0 top-full mt-1 w-44 glass-strong rounded-xl overflow-hidden z-50 shadow-xl"
                role="listbox"
                aria-label="Language options"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <button
                    key={l.code}
                    role="option"
                    aria-selected={lang === l.code}
                    className={clsx(
                      'w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10',
                      lang === l.code ? 'text-[var(--accent-primary)] font-semibold' : 'text-[var(--text-primary)]'
                    )}
                    onClick={() => { setLang(l.code as Language); setShowLang(false); }}
                  >
                    {l.nativeName} <span className="text-[var(--text-secondary)]">({l.label})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Alerts Bell */}
          <Link
            href="/dashboard/alerts"
            className="btn btn-glass btn-sm relative"
            aria-label={`Alerts${alertCount > 0 ? `, ${alertCount} active` : ''}`}
          >
            <Bell size={16} />
            {alertCount > 0 && (
              <span
                className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--accent-critical)] text-white text-xs rounded-full flex items-center justify-center font-bold badge-pulse"
                aria-hidden="true"
              >
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </Link>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="btn btn-glass btn-sm"
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      {/* Main Canvas */}
      <main className="app-canvas" id="main-content" role="main">
        {/* ARIA live region for alerts */}
        <div aria-live="polite" aria-atomic="true" className="sr-only" id="alert-live-region" />
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <div className="mobile-tab-bar glass-strong" role="navigation" aria-label="Mobile navigation">
        {navItems.slice(0, 5).map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={clsx(
              'flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors flex-1',
              pathname === item.href
                ? 'text-[var(--accent-primary)] bg-[rgba(46,134,171,0.15)]'
                : 'text-[var(--text-secondary)]'
            )}
            aria-current={pathname === item.href ? 'page' : undefined}
          >
            {NAV_ICONS[item.key]}
            <span className="text-[10px]">{item.label.split(' ')[0]}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
