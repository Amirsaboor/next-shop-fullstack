import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { listPaymentMethods } from '@/modules/payments/services/payment-method.service';

export async function GET() {
  try {
    await connectToDatabase();
    const methods = await listPaymentMethods(false);
    const safeMethods = methods.map((method) => ({
      _id: method._id,
      name: method.name,
      code: method.code,
      type: method.type,
      description: method.description,
      sortOrder: method.sortOrder,
      bankTransfer: method.type === 'bank_transfer' ? method.bankTransfer : undefined,
      crypto: method.type === 'crypto' ? method.crypto : undefined,
      cod: method.type === 'cod' ? method.cod : undefined,
    }));
    return NextResponse.json({ success: true, data: safeMethods });
  } catch (error) {
    return handleApiError(error, 'GET /api/site/payment-methods error:', 'خطا در دریافت روش‌های پرداخت');
  }
}
