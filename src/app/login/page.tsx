'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n, LANGUAGE_OPTIONS, type Language } from '@/lib/i18n/context';
import { GlassCard } from '@/components/ui/GlassCard';
import { Globe, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface Facility {
  id: number;
  name: string;
  type: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { t, lang, setLang } = useI18n();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadFacilities() {
      try {
        const res = await fetch('/api/facilities');
        if (res.ok) {
          const data = await res.json();
          setFacilities(data.facilities || []);
        }
      } catch (err) {
        console.error('Failed to load facilities:', err);
      }
    }
    loadFacilities();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Please enter employee ID and password');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        toast.success('Signed in successfully!');
        router.push('/dashboard/command');
      } else {
        const data = await res.json();
        toast.error(data.error || 'Authentication failed. Please verify credentials.');
      }
    } catch {
      toast.error('Network error during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative z-10 font-sans">
      <Toaster position="top-right" reverseOrder={false} />

      {/* Language Selector top right */}
      <div className="absolute top-4 right-4 z-50">
        <div className="relative inline-block text-left">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Language)}
            className="btn btn-glass btn-sm flex items-center gap-1.5 cursor-pointer appearance-none pr-8 py-2 border rounded-xl"
            aria-label="Select Language"
          >
            {LANGUAGE_OPTIONS.map((l) => (
              <option key={l.code} value={l.code} className="text-black dark:text-white bg-slate-900">
                {l.nativeName} ({l.label})
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-secondary)]">
            <Globe size={14} />
          </div>
        </div>
      </div>

      <GlassCard className="w-full max-w-md p-8 glass-strong rounded-3xl" hover={false}>
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--accent-primary)] to-purple-600 flex items-center justify-center text-white text-3xl font-extrabold mx-auto mb-4 shadowed font-heading">
            AS
          </div>
          <h1 className="font-heading text-2xl font-bold text-[var(--text-primary)] leading-tight">
            {t('appName')}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5 font-medium leading-relaxed">
            {t('tagline')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="form-label">{t('login.username')}</label>
            <div className="relative">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin or pharmacist"
                className="form-input pl-10"
                required
                disabled={loading}
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex.items-center flex items-center pointer-events-none text-[var(--text-secondary)]">
                <User size={16} />
              </div>
            </div>
          </div>

          <div>
            <label className="form-label">{t('login.password')}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="form-input pl-10 pr-10"
                required
                disabled={loading}
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-secondary)]">
                <Lock size={16} />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                disabled={loading}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="mt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full btn btn-primary flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {t('common.loading')}
                </>
              ) : (
                t('login.submit')
              )}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-4 border-t border-[var(--glass-border)] text-center text-xs text-[var(--text-secondary)]">
          <p className="font-semibold text-xs tracking-wider mb-2">DEMO LOGINS</p>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-left mx-auto max-w-xs">
            <div><span className="font-bold">admin</span> / admin123</div>
            <div><span className="font-bold">pharma</span> / pharma123</div>
            <div><span className="font-bold">doctor</span> / doctor123</div>
            <div><span className="font-bold">nurse</span> / nurse123</div>
            <div><span className="font-bold">officer</span> / officer123</div>
            <div><span className="font-bold">lab</span> / lab123</div>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
