import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { createWarehouseSchema } from '@/lib/validations/warehouse.schema';
import { createWarehouse, listWarehouses } from '@/modules/inventory/services/warehouse.service';

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const warehouses = await listWarehouses();
    return NextResponse.json({ success: true, data: warehouses });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/warehouses error:', 'خطا در دریافت انبارها');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = createWarehouseSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات انبار معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const warehouse = await createWarehouse(validation.data);
    return NextResponse.json({ success: true, data: warehouse }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/warehouses error:', 'خطا در ایجاد انبار');
  }
}
