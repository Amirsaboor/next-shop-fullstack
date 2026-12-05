import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { expireInventoryReservations } from '@/modules/inventory/services/inventory.service';

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ success: false, message: 'وظیفه زمان‌بندی‌شده پیکربندی نشده است' }, { status: 503 });
  }

  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: 'دسترسی غیرمجاز' }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const result = await expireInventoryReservations();
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return handleApiError(error, 'POST /api/cron/inventory/expire-reservations error:', 'خطا در آزادسازی رزروهای منقضی‌شده');
  }
}
