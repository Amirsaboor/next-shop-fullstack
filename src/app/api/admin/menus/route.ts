import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { saveMenuSchema } from '@/lib/validations/menu.schema';
import { getAdminMenus, saveMenu } from '@/modules/menus/services/menu.service';

export async function GET() {
  await connection();

  try {
    await requireAdmin();
    await connectToDatabase();
    const menus = await getAdminMenus();
    return NextResponse.json({ success: true, data: menus });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/menus error:', 'خطا در دریافت منوها');
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = saveMenuSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({
        success: false,
        message: validation.error.issues[0]?.message ?? 'اطلاعات منو معتبر نیست',
        errors: validation.error.issues,
      }, { status: 400 });
    }

    await connectToDatabase();
    const menu = await saveMenu(validation.data);
    return NextResponse.json({ success: true, data: menu });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/menus error:', 'خطا در ذخیره منو');
  }
}
