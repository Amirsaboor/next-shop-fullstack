import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import Brand from '@/modules/brands/models/brand.model';
import Category from '@/modules/categories/models/category.model';
import Product from '@/modules/products/models/product.model';
import Discount from '@/modules/discounts/models/discount.model';
import type { CreateDiscountInput, UpdateDiscountInput } from '@/lib/validations/discount.schema';

async function validateTargets(scope: CreateDiscountInput['scope'], targetIds: string[]) {
  if (scope === 'all') return;
  if (targetIds.some((id) => !mongoose.isObjectIdOrHexString(id))) {
    throw new AppError('شناسه یکی از هدف‌های تخفیف معتبر نیست', 400);
  }
  const ids = [...new Set(targetIds)];
  if (ids.length !== targetIds.length) throw new AppError('هدف تکراری انتخاب شده است', 400);

  if (scope === 'brand') {
    if (await Brand.countDocuments({ _id: { $in: ids } }) !== ids.length) {
      throw new AppError('یکی از برندهای انتخاب‌شده پیدا نشد', 404);
    }
    return;
  }
  if (scope === 'products') {
    if (await Product.countDocuments({ _id: { $in: ids } }) !== ids.length) {
      throw new AppError('یکی از محصولات انتخاب‌شده پیدا نشد', 404);
    }
    return;
  }

  const categories = await Category.find({ _id: { $in: ids } }).select('_id parent').lean();
  if (categories.length !== ids.length) throw new AppError('یکی از دسته‌بندی‌های انتخاب‌شده پیدا نشد', 404);
  if (scope === 'subcategory' && categories.some((item) => !item.parent)) {
    throw new AppError('در محدوده زیر‌دسته‌بندی فقط می‌توان زیر‌دسته‌ها را انتخاب کرد', 400);
  }
  if (scope === 'category' && categories.some((item) => item.parent)) {
    throw new AppError('در محدوده دسته‌بندی فقط می‌توان دسته‌بندی‌های اصلی را انتخاب کرد', 400);
  }
}

async function ensureNoOverlap(
  input: Pick<CreateDiscountInput, 'scope' | 'targetIds' | 'startsAt' | 'endsAt'>,
  excludeId?: string,
) {
  const filter: Record<string, unknown> = {
    scope: input.scope,
    isActive: true,
    startsAt: { $lte: input.endsAt },
    endsAt: { $gte: input.startsAt },
  };
  if (excludeId) filter._id = { $ne: excludeId };
  if (input.scope !== 'all') filter.targetIds = { $in: input.targetIds };

  if (await Discount.exists(filter)) {
    throw new AppError('برای یکی از هدف‌های انتخاب‌شده در این بازه زمانی تخفیف دیگری وجود دارد', 409);
  }
}

export async function getDiscounts() {
  return Discount.find().sort({ createdAt: -1 }).lean();
}

export async function createDiscount(input: CreateDiscountInput) {
  await validateTargets(input.scope, input.targetIds);
  await ensureNoOverlap(input);
  const code = input.code?.trim().toUpperCase() || null;
  if (code && await Discount.exists({ code })) throw new AppError('این کد تخفیف قبلاً ثبت شده است', 409);
  const discount = await Discount.create({ ...input, code });
  return discount.toObject();
}

export async function updateDiscount(id: string, input: UpdateDiscountInput) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه تخفیف معتبر نیست', 400);
  const existing = await Discount.findById(id).lean();
  if (!existing) throw new AppError('تخفیف پیدا نشد', 404);

  const next = {
    scope: input.scope ?? existing.scope,
    targetIds: input.targetIds ?? existing.targetIds.map((target) => target.toString()),
    startsAt: input.startsAt ?? existing.startsAt,
    endsAt: input.endsAt ?? existing.endsAt,
  } as Pick<CreateDiscountInput, 'scope' | 'targetIds' | 'startsAt' | 'endsAt'>;

  if (input.scope !== undefined || input.targetIds !== undefined) await validateTargets(next.scope, next.targetIds);
  if (input.isActive === true || input.scope !== undefined || input.targetIds !== undefined || input.startsAt !== undefined || input.endsAt !== undefined) {
    if (input.isActive !== false) await ensureNoOverlap(next, id);
  }

  const code = input.code === undefined ? undefined : input.code?.trim().toUpperCase() || null;
  if (code && await Discount.exists({ code, _id: { $ne: id } })) {
    throw new AppError('این کد تخفیف قبلاً ثبت شده است', 409);
  }

  const updated = await Discount.findByIdAndUpdate(
    id,
    { $set: { ...input, ...(input.code !== undefined ? { code } : {}) } },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) throw new AppError('تخفیف پیدا نشد', 404);
  return updated;
}

export async function deactivateDiscount(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه تخفیف معتبر نیست', 400);
  const updated = await Discount.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true }).lean();
  if (!updated) throw new AppError('تخفیف پیدا نشد', 404);
  return updated;
}
