import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireUser } from '@/lib/auth/require-user';
import { cryptoPaymentSubmissionSchema } from '@/lib/validations/payment-attempt.schema';
import { submitCryptoPayment } from '@/modules/payments/services/payment.service';
type RouteContext = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { userId } = await requireUser();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const validation = cryptoPaymentSubmissionSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات تراکنش رمزارز معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const attempt = await submitCryptoPayment(userId, id, validation.data);
    return NextResponse.json({ success: true, data: attempt });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/site/payments/attempts/[id] error:', 'خطا در ثبت تراکنش رمزارز');
  }
}
