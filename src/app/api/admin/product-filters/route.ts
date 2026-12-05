import { connection, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Attribute from '@/modules/attributes/models/attribute.model';
import ProductFilterConfig from '@/modules/products/models/product-filter-config.model';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه ویژگی معتبر نیست');

const conditionSchema = z.object({
  attributeId: objectIdSchema,
  values: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
  sortOrder: z.number().int().min(0).max(10000),
}).strict();

const groupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  operator: z.enum(['AND', 'OR']),
  sortOrder: z.number().int().min(0).max(10000),
  conditions: z.array(conditionSchema).min(1).max(50),
}).strict();

const configSchema = z.object({
  isEnabled: z.boolean(),
  operator: z.enum(['AND', 'OR']),
  groups: z.array(groupSchema).max(30),
}).strict().superRefine((config, context) => {
  const attributeIds = config.groups.flatMap((group) => group.conditions.map((condition) => condition.attributeId));
  if (new Set(attributeIds).size !== attributeIds.length) {
    context.addIssue({ code: 'custom', message: 'هر ویژگی فقط یک‌بار می‌تواند در تنظیمات فیلتر استفاده شود', path: ['groups'] });
  }
});

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();

    const [config, attributes] = await Promise.all([
      ProductFilterConfig.findOne({ key: 'default' }).lean(),
      Attribute.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).select('_id name slug values').lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        config: config ?? { isEnabled: false, operator: 'AND', groups: [] },
        attributes,
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/product-filters error:', 'خطا در دریافت تنظیمات فیلتر محصولات');
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const validation = configSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0]?.message ?? 'تنظیمات فیلتر معتبر نیست' },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const conditions = validation.data.groups.flatMap((group) => group.conditions);
    const attributeIds = [...new Set(conditions.map((condition) => condition.attributeId))];
    const attributes = await Attribute.find({ _id: { $in: attributeIds }, isActive: true }).select('_id values').lean();

    if (attributes.length !== attributeIds.length) {
      return NextResponse.json({ success: false, message: 'یکی از ویژگی‌های انتخاب‌شده وجود ندارد یا غیرفعال است' }, { status: 400 });
    }

    const attributeMap = new Map<string, string[]>(attributes.map((attribute) => [attribute._id.toString(), attribute.values] as const));
    for (const condition of conditions) {
      const allowedValues = attributeMap.get(condition.attributeId) ?? [];
      if (condition.values.some((value) => !allowedValues.includes(value))) {
        return NextResponse.json({ success: false, message: 'یکی از مقادیر انتخاب‌شده با مقادیر مجاز ویژگی مطابقت ندارد' }, { status: 400 });
      }
    }

    const config = await ProductFilterConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...validation.data, key: 'default' } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();

    return NextResponse.json({ success: true, data: config, message: 'تنظیمات فیلتر ذخیره شد' });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/product-filters error:', 'خطا در ذخیره تنظیمات فیلتر محصولات');
  }
}
