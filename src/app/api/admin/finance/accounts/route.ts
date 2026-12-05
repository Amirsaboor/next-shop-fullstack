import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { financialAccountSchema } from '@/lib/validations/finance.schema';
import { createFinancialAccount, listFinancialAccounts } from '@/modules/finance/services/finance.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const accounts = await listFinancialAccounts();
    return NextResponse.json({
      success: true,
      data: accounts.map((account) => ({ ...account, openingBalance: account.openingBalance.toString() })),
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/finance/accounts error:', 'خطا در دریافت حساب‌های مالی');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = financialAccountSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات حساب مالی معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const account = await createFinancialAccount(validation.data);
    return NextResponse.json({
      success: true,
      data: { ...account.toObject(), openingBalance: account.openingBalance.toString() },
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/finance/accounts error:', 'خطا در ثبت حساب مالی');
  }
}
