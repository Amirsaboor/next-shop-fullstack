import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { paymentMethodSchema } from '@/lib/validations/payment-method.schema';
import { createPaymentMethod, listPaymentMethods } from '@/modules/payments/services/payment-method.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const methods = await listPaymentMethods(true);
    return NextResponse.json({ success: true, data: methods });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/payment-methods error:', 'خطا در دریافت روش‌های پرداخت');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = paymentMethodSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات روش پرداخت معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const method = await createPaymentMethod(validation.data);
    return NextResponse.json({ success: true, data: method }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/payment-methods error:', 'خطا در ثبت روش پرداخت');
  }
}
