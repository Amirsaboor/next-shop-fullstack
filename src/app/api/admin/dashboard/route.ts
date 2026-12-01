import { connection, NextResponse } from 'next/server';

import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getAdminDashboardStats } from '@/modules/dashboard/services/dashboard.service';

export async function GET(request: Request) {
  // This endpoint depends on the current request's authentication cookie.
  await connection();

  // Access request data before try/catch so Next.js treats this as a dynamic route.
  void request.url;

  try {
    // requireAdmin also establishes the database connection.
    await requireAdmin();

    const stats = await getAdminDashboardStats();

    return NextResponse.json({ success: true, data: stats });
  } catch (error) {
    return handleApiError(
      error,
      'GET /api/admin/dashboard error:',
      'خطا در دریافت آمار داشبورد',
    );
  }
}
