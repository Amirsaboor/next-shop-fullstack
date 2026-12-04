import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getFinanceObligations } from '@/modules/finance/services/finance.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const data = await getFinanceObligations();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/finance/obligations error:', 'خطا در دریافت بدهکاران و بستانکاران');
  }
}
