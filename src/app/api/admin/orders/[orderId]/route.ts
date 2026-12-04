import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getAdminOrderById, updateAdminOrderDetails, updateAdminOrderStatus } from '@/modules/orders/services/order.service';

type RouteContext = { params: Promise<{ orderId: string }> };
const updateSchema = z.object({
  status: z.enum(['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
  note: z.string().trim().min(3, 'توضیح تغییر وضعیت حداقل باید ۳ کاراکتر باشد').max(500),
}).strict();

export async function GET(request: Request, { params }: RouteContext) {
  // These endpoints depend on the current request's authentication cookie.
  await connection();

  // Access request data before try/catch so Next.js can bail out of prerendering.
  void request.url;

  try {
    await requireAdmin();
    const { orderId } = await params;
    await connectToDatabase();
    const order = await getAdminOrderById(orderId);
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/orders/[orderId] error:', 'خطا در دریافت سفارش');
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { orderId } = await params;
    const body: unknown = await request.json();
    const validation = updateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'وضعیت سفارش معتبر نیست' }, { status: 400 });
    }

    await connectToDatabase();
    const order = await updateAdminOrderStatus(orderId, validation.data.status, validation.data.note, admin.userId);
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/orders/[orderId] error:', 'خطا در تغییر وضعیت سفارش');
  }
}


const editSchema = z.object({
  shippingAddress: z.object({
    label: z.string().trim().min(1).max(40).optional(),
    recipientName: z.string().trim().min(2).max(100).optional(),
    mobile: z.string().trim().min(10).max(15).optional(),
    province: z.string().trim().min(2).max(100).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    postalCode: z.string().trim().min(5).max(20).optional(),
    address: z.string().trim().min(5).max(500).optional(),
    plaque: z.string().trim().max(20).optional(),
    unit: z.string().trim().max(20).optional(),
  }).strict().optional(),
  customerNote: z.string().trim().max(500).optional(),
  allocations: z.array(z.object({
    orderItemIndex: z.number().int().min(0),
    items: z.array(z.object({
      warehouseId: z.string().regex(/^[a-f\\d]{24}$/i),
      quantity: z.number().int().min(1),
    }).strict()).min(1),
  }).strict()).optional(),
}).strict().refine((value) =>
  value.shippingAddress !== undefined ||
  value.customerNote !== undefined ||
  value.allocations !== undefined,
  { message: 'حداقل یک بخش برای ویرایش باید ارسال شود' },
);

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { orderId } = await params;
    const body: unknown = await request.json();
    const validation = editSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات ویرایش سفارش معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const order = await updateAdminOrderDetails(orderId, validation.data);
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/orders/[orderId] error:', 'خطا در ویرایش سفارش');
  }
}
