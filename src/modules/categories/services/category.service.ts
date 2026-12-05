import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';

import Category from '../models/category.model';
import Product from '@/modules/products/models/product.model';

export type CreateCategoryInput = {
  name: string;
  slug: string;
  description?: string;
  parent?: string | null;
};

export type UpdateCategoryInput = {
  name?: string;
  slug?: string;
  description?: string;
  parent?: string | null;
  isActive?: boolean;
  sortOrder?: number;
};

function validateCategoryId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError('شناسه دسته‌بندی معتبر نیست', 400);
  }
}

async function validateParent(parentId: string, categoryId?: string) {
  if (!mongoose.isObjectIdOrHexString(parentId)) {
    throw new AppError('شناسه دسته‌بندی والد معتبر نیست', 400);
  }

  const parentCategory = await Category.findOne({
    _id: parentId,
    isActive: true,
  })
    .select('_id')
    .lean();

  if (!parentCategory) {
    throw new AppError('دسته‌بندی والد پیدا نشد', 404);
  }

  if (categoryId) {
    let currentParentId: unknown = parentId;
    const visited = new Set<string>();

    while (currentParentId) {
      const currentId = String(currentParentId);

      if (currentId === categoryId.toLowerCase()) {
        throw new AppError('یک دسته‌بندی نمی‌تواند والد خودش یا یکی از والدهای خودش باشد', 400);
      }

      if (visited.has(currentId)) {
        throw new AppError('ساختار والد و فرزند دسته‌بندی‌ها معتبر نیست', 400);
      }

      visited.add(currentId);

      const currentCategory = await Category.findById(currentId).select('parent').lean();

      currentParentId = currentCategory?.parent ?? null;
    }
  }
}

export async function getAllCategories() {
  return Category.find().sort({ sortOrder: 1, name: 1 }).lean();
}

export async function getActiveCategories() {
  return Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
}

export async function getRootCategories() {
  return Category.find({
    parent: null,
    isActive: true,
  })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
}

export async function getCategoryById(id: string, includeInactive = false) {
  validateCategoryId(id);

  const category = await Category.findOne({ _id: id, ...(includeInactive ? {} : { isActive: true }) }).lean();

  if (!category) {
    throw new AppError('دسته‌بندی پیدا نشد', 404);
  }

  return category;
}

export async function createCategory(input: CreateCategoryInput) {
  if (input.parent) {
    await validateParent(input.parent);
  }

  const slug = input.slug.trim().toLowerCase();
  const existingSlug = await Category.exists({ slug });
  if (existingSlug) {
    throw new AppError('این نامک قبلاً برای دسته‌بندی دیگری ثبت شده است', 409);
  }

  const category = await Category.create({
    ...input,
    slug,
  });

  return category.toObject();
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  validateCategoryId(id);

  const existingCategory = await Category.findById(id).select('_id').lean();

  if (!existingCategory) {
    throw new AppError('دسته‌بندی پیدا نشد', 404);
  }

  if (input.parent) {
    await validateParent(input.parent, id);
  }

  if (input.slug !== undefined) {
    const slug = input.slug.trim().toLowerCase();
    const duplicateSlug = await Category.exists({ slug, _id: { $ne: id } });
    if (duplicateSlug) {
      throw new AppError('این نامک قبلاً برای دسته‌بندی دیگری ثبت شده است', 409);
    }
  }

  if (input.isActive === false) {
    const [activeChildren, activeProducts] = await Promise.all([
      Category.countDocuments({ parent: id, isActive: true }),
      Product.countDocuments({
        isActive: true,
        $or: [{ category: id }, { categories: id }],
      }),
    ]);
    if (activeChildren > 0 || activeProducts > 0) {
      throw new AppError('ابتدا زیرگروه‌ها و محصولات فعال این دسته‌بندی را تعیین تکلیف کنید', 409);
    }
  }

  const updateData = {
    ...input,
    ...(input.slug ? { slug: input.slug.toLowerCase() } : {}),
  };

  const updatedCategory = await Category.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true, runValidators: true },
  ).lean();

  if (!updatedCategory) {
    throw new AppError('دسته‌بندی پیدا نشد', 404);
  }

  return updatedCategory;
}

export async function deleteCategory(id: string) {
  validateCategoryId(id);

  const category = await Category.findById(id).select('_id').lean();

  if (!category) {
    throw new AppError('دسته‌بندی پیدا نشد', 404);
  }

  const [hasChildren, hasProducts] = await Promise.all([
    Category.exists({ parent: id }),
    Product.exists({ $or: [{ category: id }, { categories: id }] }),
  ]);

  if (hasChildren) {
    throw new AppError('ابتدا زیردسته‌های این دسته‌بندی را حذف یا منتقل کنید', 409);
  }
  if (hasProducts) {
    throw new AppError('ابتدا محصولات وابسته را به دسته‌بندی دیگری منتقل یا حذف کنید', 409);
  }

  await Category.findByIdAndDelete(id);

  return { id };
}
