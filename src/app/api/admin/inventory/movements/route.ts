import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { inventoryMovementQuerySchema } from '@/lib/validations/inventory.schema';
import { getInventoryMovements } from '@/modules/inventory/services/inventory.service';

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);

  try {
    await requireAdmin();
    const validation = inventoryMovementQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'فیلتر گردش موجودی معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const result = await getInventoryMovements(validation.data);
    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/inventory/movements error:', 'خطا در دریافت گردش موجودی');
  }
}
