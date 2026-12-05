import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { updateDiscountSchema } from '@/lib/validations/discount.schema';
import { deactivateDiscount, updateDiscount } from '@/modules/discounts/services/discount.service';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body: unknown = await request.json();
    const validation = updateDiscountSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        message: validation.error.issues[0]?.message ?? 'اطلاعات تخفیف معتبر نیست',
        errors: validation.error.issues,
      }, { status: 400 });
    }
    await connectToDatabase();
    return NextResponse.json({ success: true, data: await updateDiscount(id, validation.data) });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/discounts/[id] error:', 'خطا در ویرایش تخفیف');
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    await connectToDatabase();
    return NextResponse.json({
      success: true,
      data: await deactivateDiscount(id),
      message: 'تخفیف غیرفعال شد',
    });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/discounts/[id] error:', 'خطا در غیرفعال‌سازی تخفیف');
  }
}
