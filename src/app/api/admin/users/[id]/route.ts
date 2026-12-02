import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getAdminUserDetails, updateAdminUser, updateUserStatus } from '@/modules/users/services/user.service';

type RouteContext = { params: Promise<{ id: string }> };
const updateSchema = z.object({ isActive: z.boolean() }).strict();


export async function GET(_request: Request, { params }: RouteContext) {
  await connection();

  try {
    await requireAdmin();
    const { id } = await params;
    const user = await getAdminUserDetails(id);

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


const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و نقطه، خط تیره یا زیرخط باشد.'),
  mobile: z.string().trim().regex(/^09\d{9}$/),
  email: z.string().trim().email().max(254),
  role: z.enum(['customer', 'admin', 'super_admin']).optional(),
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
