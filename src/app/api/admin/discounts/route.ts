import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { createDiscountSchema } from '@/lib/validations/discount.schema';
import { createDiscount, getDiscounts } from '@/modules/discounts/services/discount.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    return NextResponse.json({ success: true, data: await getDiscounts() });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/discounts error:', 'خطا در دریافت تخفیف‌ها');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = createDiscountSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        message: validation.error.issues[0]?.message ?? 'اطلاعات تخفیف معتبر نیست',
        errors: validation.error.issues,
      }, { status: 400 });
    }
    await connectToDatabase();
    const discount = await createDiscount(validation.data);
    return NextResponse.json({ success: true, data: discount }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/discounts error:', 'خطا در ایجاد تخفیف');
  }
}
