import { connection, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { listShippingMethods } from '@/modules/shipping/services/shipping-method.service';

export async function GET() {
  await connection();
  try {
    await connectToDatabase();
    const methods = await listShippingMethods(false);
    return NextResponse.json({ success: true, data: methods });
  } catch (error) {
    return handleApiError(error, 'GET /api/site/shipping-methods error:', 'خطا در دریافت روش‌های ارسال');
  }
}
