import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
type RouteContext = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه درخواست پرداخت معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const attempt = await PaymentAttempt.findById(id).select('proofUrl');
    if (!attempt?.proofUrl) return NextResponse.json({ success:false, message:'فایل رسید برای این پرداخت ثبت نشده است' },{status:404});
    const fileKey = basename(attempt.proofUrl);
    const filePath = join(process.cwd(),'private_uploads','payment-proofs',fileKey);
    const file = await readFile(filePath);
    const contentType = fileKey.endsWith('.pdf')?'application/pdf':fileKey.endsWith('.png')?'image/png':fileKey.endsWith('.webp')?'image/webp':'image/jpeg';
    return new Response(new Uint8Array(file),{headers:{'Content-Type':contentType,'Content-Disposition':'inline; filename="payment-proof"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/payments/attempts/[id]/proof error:', 'خطا در دریافت رسید پرداخت');
  }
}
