import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { financeQuerySchema, financialTransactionSchema } from '@/lib/validations/finance.schema';
import { createFinancialTransaction, listFinancialTransactions } from '@/modules/finance/services/finance.service';

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  try {
    await requireAdmin();
    const validation = financeQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'فیلتر تراکنش‌ها معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const result = await listFinancialTransactions(validation.data);
    return NextResponse.json({ success: true, data: result.items, pagination: result.pagination });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/finance/transactions error:', 'خطا در دریافت تراکنش‌های مالی');
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const validation = financialTransactionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات تراکنش معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const transaction = await createFinancialTransaction(validation.data, admin.userId);
    return NextResponse.json({
      success: true,
      data: { ...transaction.toObject(), amount: transaction.amount.toString() },
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/finance/transactions error:', 'خطا در ثبت تراکنش مالی');
  }
}
