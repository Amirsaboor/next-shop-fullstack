import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Attribute from '@/modules/attributes/models/attribute.model';

const attributeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-zA-Z0-9-]+$/),
  values: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
  sortOrder: z.number().int().min(0).optional(),
}).strict();

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const attributes = await Attribute.find().sort({ sortOrder: 1, name: 1 }).lean();
    return NextResponse.json({ success: true, data: attributes });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/attributes error:', 'خطا در دریافت ویژگی‌ها');
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = attributeSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات ویژگی معتبر نیست' }, { status: 400 });
    }
    const values = [...new Set(validation.data.values.map((value) => value.trim()).filter(Boolean))];
    if (values.length === 0) return NextResponse.json({ success: false, message: 'حداقل یک مقدار برای ویژگی وارد کنید' }, { status: 400 });
    await connectToDatabase();
    const attribute = await Attribute.create({ ...validation.data, values });
    return NextResponse.json({ success: true, data: attribute }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/attributes error:', 'خطا در ایجاد ویژگی');
  }
}
