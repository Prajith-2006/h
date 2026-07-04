import { redirect } from 'next/navigation';
import { getSession, getNavItems } from '@/lib/auth';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AssistantPanel } from '@/components/assistant/AssistantPanel';
import getDb from '@/lib/db';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session.user) {
    redirect('/login');
  }

  const { user } = session;
  const navItems = getNavItems(user.role);

  return (
    <DashboardShell user={user} navItems={navItems}>
      {children}
      <AssistantPanel />
    </DashboardShell>
  );
}
export const dynamic = 'force-dynamic';

