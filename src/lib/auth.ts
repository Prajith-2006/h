// Auth utilities — iron-session based, role-aware
// Assumption: Using secure httpOnly cookie sessions (no JWT storage in localStorage).

import { getIronSession, SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import getDb from './db';

export type UserRole =
  | 'DISTRICT_ADMIN'
  | 'MEDICAL_OFFICER'
  | 'DOCTOR'
  | 'NURSE'
  | 'PHARMACIST'
  | 'LAB_TECHNICIAN';

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  facilityId: number | null;
  facilityName: string | null;
}

declare module 'iron-session' {
  interface IronSessionData {
    user?: SessionUser;
  }
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || 'arogya-setu-district-secret-key-32chars!!',
  cookieName: 'arogya_session',
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<{ user?: SessionUser }>(cookieStore, sessionOptions);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession();
  return session.user ?? null;
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  return user;
}

// ---------- Permission Matrix ----------
type Module =
  | 'inventory'
  | 'patients'
  | 'beds'
  | 'attendance'
  | 'laboratory'
  | 'analytics'
  | 'decisions'
  | 'alerts'
  | 'command'
  | 'reports'
  | 'users';

type Permission = 'read' | 'write' | 'none';

const PERMISSIONS: Record<UserRole, Record<Module, Permission>> = {
  DISTRICT_ADMIN: {
    inventory: 'write',
    patients: 'write',
    beds: 'write',
    attendance: 'write',
    laboratory: 'write',
    analytics: 'read',
    decisions: 'write',
    alerts: 'write',
    command: 'write',
    reports: 'write',
    users: 'write',
  },
  MEDICAL_OFFICER: {
    inventory: 'write',
    patients: 'write',
    beds: 'write',
    attendance: 'write',
    laboratory: 'write',
    analytics: 'read',
    decisions: 'write',
    alerts: 'read',
    command: 'read',
    reports: 'read',
    users: 'none',
  },
  PHARMACIST: {
    inventory: 'write',
    patients: 'read',
    beds: 'none',
    attendance: 'none',
    laboratory: 'none',
    analytics: 'none',
    decisions: 'none',
    alerts: 'read',
    command: 'none',
    reports: 'none',
    users: 'none',
  },
  NURSE: {
    inventory: 'read',
    patients: 'write',
    beds: 'write',
    attendance: 'none',
    laboratory: 'read',
    analytics: 'none',
    decisions: 'none',
    alerts: 'read',
    command: 'none',
    reports: 'none',
    users: 'none',
  },
  DOCTOR: {
    inventory: 'read',
    patients: 'write',
    beds: 'read',
    attendance: 'read',
    laboratory: 'write',
    analytics: 'none',
    decisions: 'none',
    alerts: 'read',
    command: 'none',
    reports: 'none',
    users: 'none',
  },
  LAB_TECHNICIAN: {
    inventory: 'none',
    patients: 'read',
    beds: 'none',
    attendance: 'none',
    laboratory: 'write',
    analytics: 'none',
    decisions: 'none',
    alerts: 'read',
    command: 'none',
    reports: 'none',
    users: 'none',
  },
};

export function can(role: UserRole, module: Module, action: 'read' | 'write'): boolean {
  const perm = PERMISSIONS[role]?.[module] ?? 'none';
  if (perm === 'none') return false;
  if (action === 'read') return perm === 'read' || perm === 'write';
  return perm === 'write';
}

export function getNavItems(role: UserRole) {
  const allNav = [
    { key: 'command', label: 'Command Center', href: '/dashboard/command', icon: 'Monitor' },
    { key: 'inventory', label: 'Medicine Inventory', href: '/dashboard/inventory', icon: 'Pill' },
    { key: 'patients', label: 'Patient Footfall', href: '/dashboard/patients', icon: 'Users' },
    { key: 'beds', label: 'Bed Management', href: '/dashboard/beds', icon: 'Bed' },
    { key: 'attendance', label: 'Doctor Attendance', href: '/dashboard/attendance', icon: 'UserCheck' },
    { key: 'laboratory', label: 'Laboratory', href: '/dashboard/laboratory', icon: 'FlaskConical' },
    { key: 'analytics', label: 'AI Analytics', href: '/dashboard/analytics', icon: 'Brain' },
    { key: 'decisions', label: 'Decision Engine', href: '/dashboard/decisions', icon: 'Zap' },
    { key: 'alerts', label: 'Alerts', href: '/dashboard/alerts', icon: 'Bell' },
    { key: 'reports', label: 'Reports', href: '/dashboard/reports', icon: 'FileBarChart' },
  ];
  return allNav.filter((item) => can(role, item.key as Module, 'read'));
}

// ---------- Authentication ----------
export async function verifyCredentials(username: string, password: string): Promise<SessionUser | null> {
  const db = getDb();
  const user = db.prepare(`
    SELECT u.*, f.name as facility_name
    FROM users u
    LEFT JOIN facilities f ON u.facility_id = f.id
    WHERE u.username = ? AND u.active = 1
  `).get(username) as Record<string, unknown> | undefined;

  if (!user) return null;
  const valid = await bcrypt.compare(password, user.password_hash as string);
  if (!valid) return null;

  return {
    id: user.id as number,
    username: user.username as string,
    name: user.name as string,
    role: user.role as UserRole,
    facilityId: user.facility_id as number | null,
    facilityName: user.facility_name as string | null,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
