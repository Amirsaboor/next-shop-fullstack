import { connection, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { shippingMethodSchema } from '@/lib/validations/shipping-method.schema';
import { createShippingMethod, listShippingMethods } from '@/modules/shipping/services/shipping-method.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const methods = await listShippingMethods(true);
    return NextResponse.json({ success: true, data: methods });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/shipping-methods error:', 'خطا در دریافت روش‌های ارسال');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = shippingMethodSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات روش ارسال معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const method = await createShippingMethod(validation.data);
    return NextResponse.json({ success: true, data: method }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/shipping-methods error:', 'خطا در ثبت روش ارسال');
  }
}
