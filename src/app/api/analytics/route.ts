import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, can } from '@/lib/auth';
import { runAllAI } from '@/lib/ai/analytics';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!can(user.role, 'analytics', 'read')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const aiOutput = runAllAI();
    return NextResponse.json(aiOutput);
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
