import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireUser } from '@/lib/auth/require-user';
import Order from '@/modules/orders/models/order.model';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
type RouteContext = { params: Promise<{ id: string }> };
const allowedTypes = new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],['application/pdf','pdf']]);
export async function POST(request: Request, context: RouteContext) {
  let savedPath = '';
  try {
    const { userId } = await requireUser();
    const { id } = await context.params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه درخواست پرداخت معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const attempt = await PaymentAttempt.findById(id).select('order methodSnapshot.type status');
    if (!attempt) return NextResponse.json({ success: false, message: 'درخواست پرداخت پیدا نشد' }, { status: 404 });

    const order = await Order.findOne({ _id: attempt.order, user: userId }).select('_id status payment.status');
    if (!order) return NextResponse.json({ success: false, message: 'سفارش متعلق به این حساب نیست' }, { status: 404 });
    if (order.status !== 'pending_payment' || order.payment.status !== 'pending') {
      return NextResponse.json({ success: false, message: 'این سفارش در وضعیت قابل پرداخت قرار ندارد' }, { status: 409 });
    }
    const hasExpiredReservation = await InventoryReservation.exists({
      order: order._id,
      status: 'active',
      expiresAt: { $lte: new Date() },
    });
    if (hasExpiredReservation) {
      return NextResponse.json({ success: false, message: 'مهلت رزرو موجودی تمام شده است؛ امکان بارگذاری رسید برای این سفارش وجود ندارد' }, { status: 409 });
    }
    if (attempt.methodSnapshot.type !== 'bank_transfer' || attempt.status !== 'pending') {
      return NextResponse.json({ success: false, message: 'این درخواست امکان دریافت رسید جدید ندارد' }, { status: 409 });
    }
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) return NextResponse.json({ success: false, message: 'فایل رسید را انتخاب کنید' }, { status: 400 });
    const extension = allowedTypes.get(file.type);
    if (!extension || file.size <= 0 || file.size > 5 * 1024 * 1024) return NextResponse.json({ success: false, message: 'فرمت فایل نامعتبر است یا حجم آن بیشتر از ۵ مگابایت است' }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const isJpeg = file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = file.type === 'image/png' && bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a';
    const isWebp = file.type === 'image/webp' && bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP';
    const isPdf = file.type === 'application/pdf' && bytes.subarray(0,5).toString() === '%PDF-';
    if (!(isJpeg || isPng || isWebp || isPdf)) return NextResponse.json({ success: false, message: 'محتوای فایل با فرمت اعلام‌شده مطابقت ندارد' }, { status: 400 });
    const directory = join(process.cwd(), 'private_uploads', 'payment-proofs');
    await mkdir(directory, { recursive: true });
    const fileKey = randomUUID() + '.' + extension;
    savedPath = join(directory, fileKey);
    await writeFile(savedPath, bytes);
    const updatedAttempt = await PaymentAttempt.findOneAndUpdate(
      {
        _id: attempt._id,
        order: order._id,
        status: 'pending',
        'methodSnapshot.type': 'bank_transfer',
      },
      {
        $set: { proofUrl: fileKey, status: 'processing', submittedAt: new Date() },
      },
      { new: true, runValidators: true },
    );
    if (!updatedAttempt) {
      await unlink(savedPath).catch(() => undefined);
      savedPath = '';
      return NextResponse.json({ success: false, message: 'درخواست پرداخت هم‌زمان تغییر کرده است؛ صفحه را تازه‌سازی کنید' }, { status: 409 });
    }
    return NextResponse.json({ success: true, data: { paymentAttemptId: updatedAttempt._id.toString(), status: updatedAttempt.status } });
  } catch (error) {
    if (savedPath) await unlink(savedPath).catch(() => undefined);
    return handleApiError(error, 'POST /api/site/payments/attempts/[id]/proof error:', 'خطا در بارگذاری رسید پرداخت');
  }
}
