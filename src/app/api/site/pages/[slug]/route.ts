import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { getPublishedStaticPageBySlug } from '@/modules/pages/services/static-page.service';

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  await connection();

  try {
    const { slug } = await params;
    if (!/^[a-zA-Z0-9-]{2,160}$/.test(slug)) {
      return NextResponse.json({ success: false, message: 'آدرس صفحه معتبر نیست' }, { status: 400 });
    }

    await connectToDatabase();
    const page = await getPublishedStaticPageBySlug(slug);

    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    return handleApiError(error, 'GET /api/site/pages/[slug] error:', 'خطا در دریافت صفحه');
  }
}
