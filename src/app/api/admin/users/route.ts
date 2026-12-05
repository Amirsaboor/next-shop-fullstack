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
    const result = await getAdminUsers({ ...validation.data, currentAdminRole: admin.user.role });
    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
      permissions: {
        canManageSuperAdmins: admin.user.role === 'super_admin',
        currentAdminId: admin.userId,
        canDeleteAdmins: admin.user.role === 'super_admin',
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/users error:', 'خطا در دریافت کاربران');
  }
}


const createSchema = z.object({
  firstName: z.string().trim().min(2, 'نام باید حداقل ۲ کاراکتر باشد').max(60, 'نام نمی‌تواند بیشتر از ۶۰ کاراکتر باشد'),
  lastName: z.string().trim().min(2, 'نام خانوادگی باید حداقل ۲ کاراکتر باشد').max(60, 'نام خانوادگی نمی‌تواند بیشتر از ۶۰ کاراکتر باشد'),
  username: z.string().trim().min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد').max(30, 'نام کاربری نمی‌تواند بیشتر از ۳۰ کاراکتر باشد').regex(/^[a-zA-Z0-9_.-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و نقطه، خط تیره یا زیرخط باشد.'),
  mobile: z.string().trim().regex(/^09\d{9}$/, 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.'),
  email: z.string().trim().email('لطفاً یک آدرس ایمیل معتبر وارد کنید').max(254, 'ایمیل نمی‌تواند بیشتر از ۲۵۴ کاراکتر باشد'),
  password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد').max(128, 'رمز عبور نمی‌تواند بیشتر از ۱۲۸ کاراکتر باشد'),
  role: z.enum(['customer', 'admin', 'super_admin']).optional(),
}).strict();

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    if (admin.user.role !== 'super_admin') {
      return NextResponse.json(
        { success: false, message: 'فقط مدیر ارشد اجازه ایجاد حساب کاربری دارد' },
        { status: 403 },
      );
    }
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
