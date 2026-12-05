import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { reviewPaymentAttemptSchema } from '@/lib/validations/payment-attempt.schema';
import { reviewPaymentAttempt } from '@/modules/payments/services/payment.service';
type RouteContext = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const validation = reviewPaymentAttemptSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات بررسی پرداخت معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const attempt = await reviewPaymentAttempt({ attemptId:id, status:validation.data.status, accountId:validation.data.accountId, verifiedBy:admin.userId });
    return NextResponse.json({ success:true, data:attempt });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/payments/attempts/[id] error:', 'خطا در بررسی پرداخت');
  }
}
