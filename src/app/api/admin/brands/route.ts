import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Brand from '@/modules/brands/models/brand.model';

const brandSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-zA-Z0-9-]+$/),
  sortOrder: z.number().int().min(0).optional(),
}).strict();

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const brands = await Brand.find().sort({ sortOrder: 1, name: 1 }).lean();
    return NextResponse.json({ success: true, data: brands });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/brands error:', 'خطا در دریافت برندها');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = brandSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات برند معتبر نیست' }, { status: 400 });
    }
    await connectToDatabase();
    const brand = await Brand.create(validation.data);
    return NextResponse.json({ success: true, data: brand }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/brands error:', 'خطا در ایجاد برند');
  }
}
