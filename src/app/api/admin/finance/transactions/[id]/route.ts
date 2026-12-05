import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { settleFinancialPayable } from '@/modules/finance/services/finance.service';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    await connectToDatabase();
    const transaction = await settleFinancialPayable(id, admin.userId);
    return NextResponse.json({
      success: true,
      data: { ...transaction.toObject(), amount: transaction.amount.toString() },
    });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/finance/transactions/[id] error:', 'خطا در ثبت تسویه هزینه');
  }
}
