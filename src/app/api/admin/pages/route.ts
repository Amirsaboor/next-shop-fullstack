import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { createStaticPageSchema } from '@/lib/validations/static-page.schema';
import { createStaticPage, getStaticPages } from '@/modules/pages/services/static-page.service';

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);

  try {
    await requireAdmin();

    const statusValue = searchParams.get('status');
    if (statusValue && !['draft', 'published'].includes(statusValue)) {
      return NextResponse.json(
        { success: false, message: 'وضعیت صفحه معتبر نیست' },
        { status: 400 },
      );
    }

    const search = searchParams.get('q')?.trim().slice(0, 100) ?? '';
    await connectToDatabase();

    const pages = await getStaticPages({
      status: statusValue === 'draft' || statusValue === 'published' ? statusValue : undefined,
      search,
    });

    return NextResponse.json({ success: true, data: pages });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/pages error:', 'خطا در دریافت صفحات');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const body: unknown = await request.json();
    const validation = createStaticPageSchema.safeParse(body);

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
    const page = await createStaticPage(validation.data);

    return NextResponse.json({ success: true, data: page }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/pages error:', 'خطا در ایجاد صفحه');
  }
}
