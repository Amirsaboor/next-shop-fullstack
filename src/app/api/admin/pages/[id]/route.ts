import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { updateStaticPageSchema } from '@/lib/validations/static-page.schema';
import {
  deleteStaticPage,
  getStaticPageById,
  updateStaticPage,
} from '@/modules/pages/services/static-page.service';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  await connection();

  try {
    await requireAdmin();
    const { id } = await params;
    await connectToDatabase();

    const page = await getStaticPageById(id);

    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/pages/[id] error:', 'خطا در دریافت صفحه');
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();

    const { id } = await params;
    const body: unknown = await request.json();
    const validation = updateStaticPageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: validation.error.issues[0]?.message ?? 'اطلاعات صفحه معتبر نیست',
          errors: validation.error.issues,
        },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const page = await updateStaticPage(id, validation.data);

    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/pages/[id] error:', 'خطا در ویرایش صفحه');
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    await connectToDatabase();

    await deleteStaticPage(id);

    return NextResponse.json({ success: true, message: 'صفحه با موفقیت حذف شد' });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/pages/[id] error:', 'خطا در حذف صفحه');
  }
}
