import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { inventoryTransferSchema } from '@/lib/validations/inventory.schema';
import { transferInventory } from '@/modules/inventory/services/inventory.service';

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const validation = inventoryTransferSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات انتقال موجودی معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const transfer = await transferInventory(validation.data, admin.userId);
    return NextResponse.json({ success: true, data: transfer }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/inventory/transfers error:', 'خطا در انتقال موجودی');
  }
}
