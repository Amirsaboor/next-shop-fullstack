import { connection, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const attempts = await PaymentAttempt.find({ status: { $in: ['pending','processing'] } })
      .sort({ createdAt: -1 }).limit(100).populate('order','orderNumber total currency status').lean();
    return NextResponse.json({ success: true, data: attempts.map((attempt)=>({...attempt,amount:attempt.amount.toString()})) });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/payments/attempts error:', 'خطا در دریافت درخواست‌های پرداخت');
  }
}
