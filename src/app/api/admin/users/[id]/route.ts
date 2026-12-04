import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { deleteAdminUser, getAdminUserDetails, updateAdminUser, updateUserStatus } from '@/modules/users/services/user.service';

type RouteContext = { params: Promise<{ id: string }> };
const updateSchema = z.object({ isActive: z.boolean() }).strict();


export async function GET(_request: Request, { params }: RouteContext) {
  await connection();

  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const user = await getAdminUserDetails(id, admin.user.role);

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/users/[id] error:', 'خطا در دریافت اطلاعات کاربر');
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body: unknown = await request.json();
    const validation = updateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'وضعیت کاربر معتبر نیست' }, { status: 400 });
    }

    const user = await updateUserStatus(id, validation.data.isActive, admin.userId, admin.user.role);
    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/users/[id] error:', 'خطا در تغییر وضعیت کاربر');
  }
}


export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const result = await deleteAdminUser(id, admin.userId, admin.user.role);

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/users/[id] error:', 'خطا در حذف کاربر');
  }
}


const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(2, 'نام باید حداقل ۲ کاراکتر باشد').max(60, 'نام نمی‌تواند بیشتر از ۶۰ کاراکتر باشد'),
  lastName: z.string().trim().min(2, 'نام خانوادگی باید حداقل ۲ کاراکتر باشد').max(60, 'نام خانوادگی نمی‌تواند بیشتر از ۶۰ کاراکتر باشد'),
  username: z.string().trim().min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد').max(30, 'نام کاربری نمی‌تواند بیشتر از ۳۰ کاراکتر باشد').regex(/^[a-zA-Z0-9_.-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و نقطه، خط تیره یا زیرخط باشد.'),
  mobile: z.string().trim().regex(/^09\d{9}$/, 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.'),
  email: z.string().trim().email('لطفاً یک آدرس ایمیل معتبر وارد کنید').max(254, 'ایمیل نمی‌تواند بیشتر از ۲۵۴ کاراکتر باشد'),
  role: z.enum(['customer', 'admin', 'super_admin']).optional(),
  isActive: z.boolean(),
}).strict();

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body: unknown = await request.json();
    const validation = profileUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات کاربر معتبر نیست' },
        { status: 400 },
      );
    }

    const user = await updateAdminUser(
      id,
      validation.data,
      admin.userId,
      admin.user.role,
    );
    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/users/[id] error:', 'خطا در ویرایش کاربر');
  }
}
