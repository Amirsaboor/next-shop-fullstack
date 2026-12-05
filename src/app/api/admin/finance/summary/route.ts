import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getFinanceSummary } from '@/modules/finance/services/finance.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const summary = await getFinanceSummary();
    return NextResponse.json({ success: true, data: summary });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/finance/summary error:', 'خطا در دریافت خلاصه مالی');
  }
}
