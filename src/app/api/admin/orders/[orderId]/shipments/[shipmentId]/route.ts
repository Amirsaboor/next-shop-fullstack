import { NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { updateShipmentStatus } from '@/modules/orders/services/order.service';

type RouteContext = { params: Promise<{ orderId: string; shipmentId: string }> };
const updateShipmentSchema = z.object({
  status: z.enum(['shipped', 'delivered']),
  trackingCode: z.string().trim().max(120).optional(),
}).strict();

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { orderId, shipmentId } = await context.params;
    const body: unknown = await request.json();
    const validation = updateShipmentSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات محموله معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const order = await updateShipmentStatus(
      orderId,
      shipmentId,
      validation.data.status,
      validation.data.trackingCode ?? '',
      admin.userId,
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/orders/[orderId]/shipments/[shipmentId] error:', 'خطا در بروزرسانی محموله');
  }
}
