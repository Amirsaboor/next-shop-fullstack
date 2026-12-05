import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { paymentMethodSchema } from '@/lib/validations/payment-method.schema';
import { setPaymentMethodStatus, updatePaymentMethod } from '@/modules/payments/services/payment-method.service';

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const validation = paymentMethodSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات روش پرداخت معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const method = await updatePaymentMethod(id, validation.data);
    return NextResponse.json({ success: true, data: method });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/payment-methods/[id] error:', 'خطا در ویرایش روش پرداخت');
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null || !('isActive' in body) || typeof body.isActive !== 'boolean') {
      return NextResponse.json({ success: false, message: 'وضعیت روش پرداخت معتبر نیست' }, { status: 400 });
    }

    await connectToDatabase();
    const method = await setPaymentMethodStatus(id, body.isActive);
    return NextResponse.json({ success: true, data: method });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/payment-methods/[id] error:', 'خطا در تغییر وضعیت روش پرداخت');
  }
}
