import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { updateWarehouseSchema } from '@/lib/validations/warehouse.schema';
import { deactivateWarehouse, updateWarehouse } from '@/modules/inventory/services/warehouse.service';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body: unknown = await request.json();
    const validation = updateWarehouseSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات انبار معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const warehouse = await updateWarehouse(id, validation.data);
    return NextResponse.json({ success: true, data: warehouse });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/warehouses/[id] error:', 'خطا در ویرایش انبار');
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await connectToDatabase();
    const warehouse = await deactivateWarehouse(id);
    return NextResponse.json({ success: true, data: warehouse });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/warehouses/[id] error:', 'خطا در غیرفعال‌سازی انبار');
  }
}
