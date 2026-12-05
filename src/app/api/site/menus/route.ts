import { NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { getPublicMenus } from '@/modules/menus/services/menu.service';

export async function GET() {
  try {
    await connectToDatabase();
    const menus = await getPublicMenus();
    return NextResponse.json({ success: true, data: menus });
  } catch (error) {
    return handleApiError(error, 'GET /api/site/menus error:', 'خطا در دریافت منوهای فروشگاه');
  }
}
