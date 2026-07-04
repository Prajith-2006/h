import { redirect } from 'next/navigation';

export default function HomeRedirect() {
  redirect('/login');
}
export const dynamic = 'force-dynamic';
