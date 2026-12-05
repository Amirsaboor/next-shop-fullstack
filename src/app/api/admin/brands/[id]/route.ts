import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Brand from '@/modules/brands/models/brand.model';
import Product from '@/modules/products/models/product.model';

type RouteContext = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-zA-Z0-9-]+$/).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه برند معتبر نیست' }, { status: 400 });
    const body: unknown = await request.json();
    const validation = updateSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0]?.message ?? 'اطلاعات برند معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const session = await mongoose.startSession();
    let updatedBrand: unknown = null;
    try {
      await session.withTransaction(async () => {
        const brand = await Brand.findById(id).session(session);
        if (!brand) return;
        Object.assign(brand, validation.data);
        await brand.save({ session });
        if (validation.data.name !== undefined) {
          await Product.updateMany(
            { brandId: brand._id },
            { $set: { brand: brand.name } },
            { session },
          );
        }
        updatedBrand = brand.toObject();
      });
    } finally {
      await session.endSession();
    }
    if (!updatedBrand) return NextResponse.json({ success: false, message: 'برند پیدا نشد' }, { status: 404 });
    return NextResponse.json({ success: true, data: updatedBrand });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/brands/[id] error:', 'خطا در ویرایش برند');
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!mongoose.isObjectIdOrHexString(id)) return NextResponse.json({ success: false, message: 'شناسه برند معتبر نیست' }, { status: 400 });
    await connectToDatabase();
    const brand = await Brand.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true }).lean();
    if (!brand) return NextResponse.json({ success: false, message: 'برند پیدا نشد' }, { status: 404 });
    return NextResponse.json({ success: true, data: brand, message: 'برند غیرفعال شد' });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/brands/[id] error:', 'خطا در غیرفعال‌سازی برند');
  }
}
