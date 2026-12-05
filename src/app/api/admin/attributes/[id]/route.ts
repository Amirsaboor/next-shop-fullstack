import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Attribute from '@/modules/attributes/models/attribute.model';
import Product from '@/modules/products/models/product.model';

type RouteContext = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-zA-Z0-9-]+$/).optional(),
  values: z.array(z.string().trim().min(1).max(100)).min(1).max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه ویژگی معتبر نیست' }, { status: 400 });
    const body: unknown = await request.json();
    const validation = updateSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات ویژگی معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const data = { ...validation.data, ...(validation.data.values ? { values: [...new Set(validation.data.values)] } : {}) };
    const currentAttribute = await Attribute.findById(id).select('values').lean();
    if (!currentAttribute) return NextResponse.json({ success: false, message: 'ویژگی پیدا نشد' }, { status: 404 });
    if (data.values) {
      const removedValues = currentAttribute.values.filter((value: string) => !data.values?.includes(value));
      if (removedValues.length > 0) {
        const isUsed = await Product.exists({
          attributes: { $elemMatch: { attribute: id, values: { $in: removedValues } } },
        });
        if (isUsed) {
          return NextResponse.json({ success: false, message: 'بعضی مقادیر حذف‌شده در محصولات استفاده شده‌اند؛ ابتدا مشخصات محصولات را اصلاح کنید' }, { status: 409 });
        }
      }
    }
    const attribute = await Attribute.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
    if (!attribute) return NextResponse.json({ success: false, message: 'ویژگی پیدا نشد' }, { status: 404 });
    return NextResponse.json({ success: true, data: attribute });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/attributes/[id] error:', 'خطا در ویرایش ویژگی');
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه ویژگی معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const attribute = await Attribute.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true }).lean();
    if (!attribute) return NextResponse.json({ success: false, message: 'ویژگی پیدا نشد' }, { status: 404 });
    return NextResponse.json({ success: true, data: attribute, message: 'ویژگی غیرفعال شد' });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/attributes/[id] error:', 'خطا در غیرفعال‌سازی ویژگی');
  }
}
