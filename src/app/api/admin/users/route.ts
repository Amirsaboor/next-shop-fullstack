import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { createAdminUser, getAdminUsers } from '@/modules/users/services/user.service';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(120).optional(),
  role: z.enum(['all', 'customer', 'admin', 'super_admin']).default('all'),
  status: z.enum(['all', 'active', 'inactive']).default('all'),
}).strict();

export async function GET(request: Request) {
  // These endpoints depend on the current request's authentication cookie.
  await connection();

  // Access request data before try/catch so Next.js can bail out of prerendering.
  const { searchParams } = new URL(request.url);

  try {
    const admin = await requireAdmin();
    const validation = querySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'فیلتر کاربران معتبر نیست' }, { status: 400 });
    }

    await connectToDatabase();
    const result = await getAdminUsers(validation.data);
    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
      permissions: { canManageSuperAdmins: admin.user.role === 'super_admin' },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/users error:', 'خطا در دریافت کاربران');
  }
}


const createSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و نقطه، خط تیره یا زیرخط باشد.'),
  mobile: z.string().trim().regex(/^09\d{9}$/),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(['customer', 'admin', 'super_admin']).optional(),
}).strict();

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const validation = createSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات کاربر معتبر نیست' },
        { status: 400 },
      );
    }

    const user = await createAdminUser(validation.data, admin.user.role);
    return NextResponse.json({ success: true, data: user }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/users error:', 'خطا در ایجاد کاربر');
  }
}
