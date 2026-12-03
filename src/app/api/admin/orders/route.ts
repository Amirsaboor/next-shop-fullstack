import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getAdminOrders } from '@/modules/orders/services/order.service';

const dateSchema = z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).refine((value) => {
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'تاریخ معتبر نیست');

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  status: z.enum(['all', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).default('all'),
  paymentStatus: z.enum(['all', 'pending', 'paid', 'failed', 'cancelled', 'refunded']).default('all'),
  search: z.string().trim().max(100).optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  minTotal: z.coerce.number().min(0).optional(),
  maxTotal: z.coerce.number().min(0).optional(),
  city: z.string().trim().max(80).optional(),
  sortBy: z.enum(['createdAt', 'total']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).strict().superRefine((value, context) => {
  if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['dateTo'], message: 'بازه تاریخ معتبر نیست' });
  }
  if (value.minTotal !== undefined && value.maxTotal !== undefined && value.minTotal > value.maxTotal) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxTotal'], message: 'حداکثر مبلغ باید بیشتر از حداقل مبلغ باشد' });
  }
});

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);

  try {
    await requireAdmin();
    const validation = querySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'فیلتر سفارش‌ها معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const result = await getAdminOrders(validation.data);
    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
      stats: result.stats,
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/orders error:', 'خطا در دریافت سفارش‌های مدیریتی');
  }
}
