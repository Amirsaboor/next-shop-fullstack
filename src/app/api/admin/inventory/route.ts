import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { inventoryAdjustmentSchema, inventoryQuerySchema } from '@/lib/validations/inventory.schema';
import { adjustInventory, getInventory } from '@/modules/inventory/services/inventory.service';

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);

  try {
    await requireAdmin();
    const validation = inventoryQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'فیلتر موجودی معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const result = await getInventory(validation.data);
    return NextResponse.json({ success: true, data: result.items, pagination: result.pagination });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/inventory error:', 'خطا در دریافت موجودی انبارها');
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const validation = inventoryAdjustmentSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات اصلاح موجودی معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const balance = await adjustInventory(validation.data, admin.userId);
    return NextResponse.json({ success: true, data: balance });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/inventory error:', 'خطا در اصلاح موجودی');
  }
}
