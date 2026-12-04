import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getAdminUserOrders } from '@/modules/users/services/user.service';

type RouteContext = { params: Promise<{ id: string }> };

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
}).strict();

export async function GET(request: Request, { params }: RouteContext) {
  await connection();
  const { searchParams } = new URL(request.url);

  try {
    const admin = await requireAdmin();

    const validation = querySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'صفحه‌بندی سفارش‌ها معتبر نیست' },
        { status: 400 },
      );
    }

    const { id } = await params;
    const result = await getAdminUserOrders(id, validation.data.page, validation.data.limit, admin.user.role);

    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/users/[id]/orders error:', 'خطا در دریافت سفارش‌های کاربر');
  }
}
