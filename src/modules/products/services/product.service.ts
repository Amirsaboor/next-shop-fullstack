import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import Category from '@/modules/categories/models/category.model';
import Brand from '@/modules/brands/models/brand.model';
import Attribute from '@/modules/attributes/models/attribute.model';
import InventoryBalance from '@/modules/inventory/models/inventory-balance.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
import '@/modules/inventory/models/warehouse.model';

import Product from '../models/product.model';

export type ProductImageInput = { url: string; alt?: string; isPrimary?: boolean };
export type ProductSpecificationInput = { name: string; value: string };
export type ProductVariantInput = {
  name: string;
  sku: string;
  attributes?: ProductSpecificationInput[];
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  isActive?: boolean;
};

export type CreateProductInput = {
  name: string;
  productCode: string;
  slug: string;
  description?: string;
  summary?: string;
  category: string;
  categories?: string[];
  brand?: string;
  brandId?: string | null;
  attributes?: { attributeId: string; values: string[] }[];
  images?: ProductImageInput[];
  specifications?: ProductSpecificationInput[];
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  stock?: number;
  hasVariants?: boolean;
  variants?: ProductVariantInput[];
  tags?: string[];
  seoTitle?: string;
  metaDescription?: string;
  metaKeywords?: string[];
  isFeatured?: boolean;
  sortOrder?: number;
};

export type UpdateProductInput = Partial<CreateProductInput> & { isActive?: boolean };

export type GetProductsOptions = {
  page?: number;
  limit?: number;
  category?: string;
  brand?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'name';
  featured?: boolean;
  isActive?: boolean;
  includeInactive?: boolean;
  includeCategoryDescendants?: boolean;
};

function validateProductId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه محصول معتبر نیست', 400);
}

async function validateCategories(categoryIds: string[]) {
  const uniqueIds = [...new Set(categoryIds)];
  if (uniqueIds.length === 0 || uniqueIds.some((id) => !mongoose.isObjectIdOrHexString(id))) {
    throw new AppError('حداقل یک دسته‌بندی معتبر انتخاب کنید', 400);
  }

  const count = await Category.countDocuments({ _id: { $in: uniqueIds }, isActive: true });
  if (count !== uniqueIds.length) throw new AppError('یکی از دسته‌بندی‌ها پیدا نشد یا غیرفعال است', 404);
  return uniqueIds;
}

async function validateBrandAndAttributes(brandId?: string | null, attributes: { attributeId: string; values: string[] }[] = []) {
  if (brandId) {
    if (!mongoose.isObjectIdOrHexString(brandId) || !(await Brand.exists({ _id: brandId, isActive: true }))) {
      throw new AppError('برند انتخاب‌شده معتبر یا فعال نیست', 400);
    }
  }

  for (const item of attributes) {
    if (!mongoose.isObjectIdOrHexString(item.attributeId)) throw new AppError('شناسه ویژگی معتبر نیست', 400);
    const attribute = await Attribute.findOne({ _id: item.attributeId, isActive: true }).select('values').lean();
    if (!attribute || item.values.length === 0 || item.values.some((value) => !attribute.values.includes(value))) {
      throw new AppError('مقادیر انتخاب‌شده برای یکی از ویژگی‌ها معتبر نیستند', 400);
    }
  }
}

function calculateDiscountedPrice(originalPrice: number, discountPercent: number) {
  const calculated = originalPrice * (1 - discountPercent / 100);
  return Math.floor(calculated / 1000) * 1000;
}

function normalizePrice(input: {
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
}) {
  if (input.discountPercent != null) {
    if (input.compareAtPrice == null) {
      throw new AppError('برای محاسبه تخفیف، قیمت قبل از تخفیف الزامی است', 400);
    }
    if (input.discountPercent < 0 || input.discountPercent > 100) {
      throw new AppError('درصد تخفیف باید بین صفر تا صد باشد', 400);
    }
    return {
      price: calculateDiscountedPrice(input.compareAtPrice, input.discountPercent),
      compareAtPrice: input.compareAtPrice,
      discountPercent: input.discountPercent,
    };
  }

  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new AppError('قیمت محصول معتبر نیست', 400);
  }
  if (input.compareAtPrice != null && input.compareAtPrice < input.price) {
    throw new AppError('قیمت قبل از تخفیف نمی‌تواند کمتر از قیمت فروش باشد', 400);
  }
  return {
    price: input.price,
    compareAtPrice: input.compareAtPrice ?? null,
    discountPercent: null,
  };
}

function validateVariants(hasVariants: boolean, variants: ProductVariantInput[]) {
  if (hasVariants && variants.length === 0) throw new AppError('برای محصول دارای تنوع، حداقل یک تنوع ثبت کنید', 400);
  if (!hasVariants && variants.length > 0) throw new AppError('برای ثبت تنوع‌ها، hasVariants باید فعال باشد', 400);

  const skus = variants.map((variant) => variant.sku.trim().toUpperCase());
  if (new Set(skus).size !== skus.length) throw new AppError('کد SKU تنوع‌های یک محصول باید یکتا باشد', 400);

  for (const variant of variants) {
    if (!Number.isFinite(variant.price) || variant.price < 0) throw new AppError('قیمت هر تنوع معتبر نیست', 400);
    if (variant.compareAtPrice != null && variant.compareAtPrice < variant.price) {
      throw new AppError('قیمت قبل از تخفیف تنوع نمی‌تواند کمتر از قیمت فروش باشد', 400);
    }
    if (!Number.isInteger(variant.stock) || variant.stock < 0) throw new AppError('موجودی هر تنوع باید عدد صحیح نامنفی باشد', 400);
  }
}

type InventoryAwareProduct = {
  _id: mongoose.Types.ObjectId;
  hasVariants: boolean;
  stock?: number;
  variants?: Array<{
    _id: mongoose.Types.ObjectId;
    isActive: boolean;
    stock?: number;
  }>;
};

type PopulatedInventoryBalance = {
  product: mongoose.Types.ObjectId;
  variant: mongoose.Types.ObjectId | null;
  quantity: number;
  reserved: number;
  warehouse: { isActive: boolean } | null;
};

async function attachInventoryStock<T extends InventoryAwareProduct>(products: T[]): Promise<T[]> {
  if (products.length === 0) return products;

  const balances = (await InventoryBalance.find({
    product: { $in: products.map((product) => product._id) },
  })
    .populate('warehouse', 'isActive')
    .lean()) as unknown as PopulatedInventoryBalance[];

  const availableByItem = new Map<string, number>();
  for (const balance of balances) {
    if (!balance.warehouse?.isActive) continue;
    const key = balance.product.toString() + ':' + (balance.variant?.toString() ?? 'base');
    availableByItem.set(
      key,
      (availableByItem.get(key) ?? 0) + Math.max(0, balance.quantity - balance.reserved),
    );
  }

  return products.map((product) => {
    const productId = product._id.toString();
    if (product.hasVariants) {
      const variants = (product.variants ?? []).map((variant) => ({
        ...variant,
        stock: availableByItem.get(productId + ':' + variant._id.toString()) ?? 0,
      }));
      return {
        ...product,
        variants,
        stock: variants.reduce((total, variant) => total + (variant.isActive ? variant.stock ?? 0 : 0), 0),
      } as T;
    }

    return {
      ...product,
      stock: availableByItem.get(productId + ':base') ?? 0,
    } as T;
  });
}

async function getCategoryAndDescendantIds(categoryId: string): Promise<string[]> {
  const categoryIds = [categoryId];
  const visited = new Set(categoryIds);
  let parentIds = [categoryId];

  while (parentIds.length > 0) {
    const children = await Category.find({ parent: { $in: parentIds } }).select('_id').lean();
    const nextParentIds = children
      .map((category) => category._id.toString())
      .filter((id) => !visited.has(id));

    nextParentIds.forEach((id) => visited.add(id));
    categoryIds.push(...nextParentIds);
    parentIds = nextParentIds;
  }

  return categoryIds;
}

export async function getProducts(options: GetProductsOptions = {}) {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 12)));
  const filter: Record<string, unknown> = options.includeInactive ? {} : { isActive: options.isActive ?? true };

  if (options.category) {
    if (!mongoose.isObjectIdOrHexString(options.category)) throw new AppError('شناسه دسته‌بندی معتبر نیست', 400);
    const categoryIds = options.includeCategoryDescendants
      ? await getCategoryAndDescendantIds(options.category)
      : [options.category];
    filter.$or = [
      { categories: { $in: categoryIds } },
      { category: { $in: categoryIds } },
    ];
  }

  if (options.brand) {
    if (!mongoose.isObjectIdOrHexString(options.brand)) throw new AppError('شناسه برند معتبر نیست', 400);
    filter.brandId = options.brand;
  }

  const searchTerm = options.search?.trim();
  if (options.featured !== undefined) filter.isFeatured = options.featured;
  if (options.minPrice !== undefined || options.maxPrice !== undefined) {
    filter.price = {
      ...(options.minPrice !== undefined ? { $gte: options.minPrice } : {}),
      ...(options.maxPrice !== undefined ? { $lte: options.maxPrice } : {}),
    };
  }

  const sortOptions = {
    newest: { createdAt: -1 }, oldest: { createdAt: 1 }, 'price-asc': { price: 1 },
    'price-desc': { price: -1 }, name: { name: 1 },
  } as const;

  if (searchTerm) {
    const escapedSearch = searchTerm.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const productCodeFilter = {
      $and: [
        { ...filter },
        { productCode: { $regex: '^' + escapedSearch } },
      ],
    };

    const [matchingCodeProducts, matchingCodeTotal] = await Promise.all([
      Product.find(productCodeFilter).sort(sortOptions[options.sort ?? 'newest'])
        .skip((page - 1) * limit).limit(limit)
        .populate('category', 'name slug').populate('categories', 'name slug').populate('brandId', 'name').populate('attributes.attribute', 'name values').lean(),
      Product.countDocuments(productCodeFilter),
    ]);

    if (matchingCodeTotal > 0) {
      return {
        items: await attachInventoryStock(matchingCodeProducts as unknown as InventoryAwareProduct[]),
        pagination: {
          page, limit, total: matchingCodeTotal, totalPages: Math.ceil(matchingCodeTotal / limit),
          hasNextPage: page * limit < matchingCodeTotal, hasPreviousPage: page > 1,
        },
      };
    }

    filter.$text = { $search: searchTerm };
  }

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sortOptions[options.sort ?? 'newest'])
      .skip((page - 1) * limit).limit(limit)
      .populate('category', 'name slug').populate('categories', 'name slug').populate('brandId', 'name').populate('attributes.attribute', 'name values').lean(),
    Product.countDocuments(filter),
  ]);

  return {
    items: await attachInventoryStock(products as unknown as InventoryAwareProduct[]),
    pagination: {
      page, limit, total, totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total, hasPreviousPage: page > 1,
    },
  };
}

export async function getProductById(id: string, includeInactive = false) {
  validateProductId(id);
  const product = await Product.findOne({ _id: id, ...(includeInactive ? {} : { isActive: true }) })
    .populate('category', 'name slug').populate('categories', 'name slug').populate('brandId', 'name').populate('attributes.attribute', 'name values').lean();
  if (!product) throw new AppError('محصول پیدا نشد', 404);
  const [productWithInventory] = await attachInventoryStock([product as unknown as InventoryAwareProduct]);
  return productWithInventory;
}

export async function createProduct(input: CreateProductInput) {
  const categoryIds = await validateCategories(input.categories?.length ? input.categories : [input.category]);
  const normalizedPrice = normalizePrice(input);
  await validateBrandAndAttributes(input.brandId, input.attributes);
  const selectedBrand = input.brandId ? await Brand.findById(input.brandId).select('name').lean() : null;
  const hasVariants = input.hasVariants ?? false;
  const variants = input.variants ?? [];
  validateVariants(hasVariants, variants);

  if (!hasVariants && (!Number.isInteger(input.stock ?? 0) || (input.stock ?? 0) < 0)) {
    throw new AppError('موجودی محصول باید عدد صحیح نامنفی باشد', 400);
  }

  const product = await Product.create({
    ...input,
    category: categoryIds[0],
    categories: categoryIds,
    ...normalizedPrice,
    productCode: input.productCode.trim().toUpperCase(),
    hasVariants,
    variants: variants.map((variant) => ({ ...variant, stock: 0 })),
    stock: 0,
    slug: input.slug.toLowerCase(),
    brand: selectedBrand?.name ?? input.brand?.trim() ?? '',
    brandId: input.brandId ?? null,
    attributes: input.attributes?.map((item) => ({ attribute: item.attributeId, values: item.values })) ?? [],
    tags: input.tags?.map((tag) => tag.trim()).filter(Boolean) ?? [],
    metaKeywords: input.metaKeywords?.map((keyword) => keyword.trim()).filter(Boolean) ?? [],
  });

  return product.toObject();
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  validateProductId(id);
  const existingProduct = (await Product.findById(id).lean()) as unknown as {
    price: number;
    compareAtPrice: number | null;
    discountPercent: number | null;
    hasVariants: boolean;
    variants: Array<{
      _id: mongoose.Types.ObjectId;
      name: string;
      sku: string;
      price: number;
      compareAtPrice: number | null;
      stock: number;
      isActive: boolean;
      attributes: ProductSpecificationInput[];
    }>;
  } | null;
  if (!existingProduct) throw new AppError('محصول پیدا نشد', 404);

  if (input.brandId !== undefined || input.attributes !== undefined) {
    await validateBrandAndAttributes(input.brandId, input.attributes ?? []);
  }
  const selectedBrand = input.brandId ? await Brand.findById(input.brandId).select('name').lean() : null;

  const categoryIds = input.categories !== undefined
    ? await validateCategories(input.categories)
    : input.category
      ? await validateCategories([input.category])
      : undefined;

  const nextCompareAtPrice = input.compareAtPrice !== undefined ? input.compareAtPrice : existingProduct.compareAtPrice;
  const nextDiscountPercent = input.discountPercent !== undefined ? input.discountPercent : existingProduct.discountPercent;
  const nextPriceInput = input.price !== undefined ? input.price : existingProduct.price;
  const normalizedPrice = input.discountPercent !== undefined
    ? normalizePrice({ price: nextPriceInput, compareAtPrice: nextCompareAtPrice, discountPercent: nextDiscountPercent })
    : input.price !== undefined || input.compareAtPrice !== undefined
      ? normalizePrice({ price: nextPriceInput, compareAtPrice: nextCompareAtPrice, discountPercent: null })
      : {};

  const nextHasVariants = input.hasVariants ?? existingProduct.hasVariants;
  const nextVariants = input.variants ?? existingProduct.variants;
  validateVariants(nextHasVariants, nextVariants as ProductVariantInput[]);

  if (input.stock !== undefined && (!Number.isInteger(input.stock) || input.stock < 0)) {
    throw new AppError('موجودی محصول باید عدد صحیح نامنفی باشد', 400);
  }

  const updateData = {
    ...input,
    ...(categoryIds ? { categories: categoryIds, category: categoryIds[0] } : {}),
    ...normalizedPrice,
    ...(input.brandId !== undefined ? { brandId: input.brandId || null, brand: selectedBrand?.name ?? '' } : {}),
    ...(input.attributes !== undefined ? { attributes: input.attributes.map((item) => ({ attribute: item.attributeId, values: item.values })) } : {}),
    ...(input.productCode ? { productCode: input.productCode.trim().toUpperCase() } : {}),
    ...(input.slug ? { slug: input.slug.toLowerCase() } : {}),
    ...(input.tags ? { tags: input.tags.map((tag) => tag.trim()).filter(Boolean) } : {}),
    ...(input.metaKeywords ? { metaKeywords: input.metaKeywords.map((keyword) => keyword.trim()).filter(Boolean) } : {}),
  };

  // Inventory is managed by InventoryBalance, never by the legacy stock fields on Product.
  delete updateData.stock;

  if (input.variants !== undefined) {
    const existingVariants = existingProduct.variants ?? [];
    const incomingSkus = new Set(input.variants.map((variant) => variant.sku.trim().toUpperCase()));
    const removedVariants = existingVariants.filter(
      (variant) => !incomingSkus.has(variant.sku.trim().toUpperCase()),
    );
    const removedVariantIds = removedVariants.map((variant) => variant._id);

    if (removedVariantIds.length > 0) {
      const [balancesWithStock, activeReservations] = await Promise.all([
        InventoryBalance.countDocuments({
          product: id,
          variant: { $in: removedVariantIds },
          $or: [{ quantity: { $gt: 0 } }, { reserved: { $gt: 0 } }],
        }),
        InventoryReservation.countDocuments({
          product: id,
          variant: { $in: removedVariantIds },
          status: { $in: ['active', 'confirmed'] },
        }),
      ]);

      const hasLegacyStock = removedVariants.some((variant) => variant.stock > 0);
      if (hasLegacyStock || balancesWithStock > 0 || activeReservations > 0) {
        throw new AppError(
          'ابتدا موجودی و رزروهای فعال این تنوع را تعیین تکلیف کنید؛ سپس می‌توانید آن را حذف کنید',
          409,
        );
      }
    }

    updateData.variants = input.variants.map((variant) => {
      const existing = existingVariants.find(
        (item) => item.sku.trim().toUpperCase() === variant.sku.trim().toUpperCase(),
      );
      return {
        ...variant,
        ...(existing ? { _id: existing._id } : {}),
        stock: existing?.stock ?? 0,
      } as ProductVariantInput;
    });
  }

  const product = await Product.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true })
    .populate('category', 'name slug').populate('categories', 'name slug').lean();
  if (!product) throw new AppError('محصول پیدا نشد', 404);
  return product;
}

export async function archiveProduct(id: string) {
  validateProductId(id);
  const product = await Product.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true })
    .select('_id isActive').lean();
  if (!product) throw new AppError('محصول پیدا نشد', 404);
  return product;
}
