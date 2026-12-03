import 'server-only';

import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import Address from '@/modules/addresses/models/address.model';
import Cart from '@/modules/cart/models/cart.model';
import Order from '@/modules/orders/models/order.model';
import Product from '@/modules/products/models/product.model';
import User from '@/modules/users/models/user.model';
import type { CreateOrderInput } from '@/lib/validations/order.schema';

type OrderProductImage = { url: string; isPrimary: boolean };

type OrderProductVariant = {
  _id: mongoose.Types.ObjectId;
  isActive: boolean;
  stock: number;
  price: number;
  compareAtPrice?: number | null;
  name: string;
  sku: string;
  attributes: Array<{ name: string; value: string }>;
};

type OrderProduct = {
  _id: mongoose.Types.ObjectId;
  productCode: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  hasVariants: boolean;
  variants: OrderProductVariant[];
  images: OrderProductImage[];
};

function createOrderNumber() {
  const date = new Date();
  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('');

  return `ORD-${datePart}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const session = await mongoose.startSession();
  const orderNumber = createOrderNumber();
  let createdOrderId: mongoose.Types.ObjectId | null = null;

  try {
    await session.withTransaction(async () => {
      const [cart, address] = await Promise.all([
        Cart.findOne({ user: userId }).session(session),
        Address.findOne({
          _id: input.addressId,
          user: userId,
        }).session(session),
      ]);

      if (!address) {
        throw new AppError('آدرس انتخاب‌شده پیدا نشد', 404);
      }

      if (!cart || cart.items.length === 0) {
        throw new AppError('سبد خرید شما خالی است', 400);
      }

      const orderItems = [];

      for (const cartItem of cart.items) {
        const product = (await Product.findOne({
          _id: cartItem.product,
          isActive: true,
        })
          .session(session)
          .lean()) as OrderProduct | null;

        if (!product) {
          throw new AppError(
            'یکی از محصولات سبد خرید دیگر قابل سفارش نیست؛ سبد را بررسی کنید',
            409,
          );
        }

        let unitPrice = product.price;
        let compareAtPrice = product.compareAtPrice ?? null;
        let variantSnapshot = {
          id: null as string | null,
          name: null as string | null,
          sku: null as string | null,
          attributes: [] as Array<{ name: string; value: string }>,
        };
        let availableStock = product.stock;

        if (product.hasVariants) {
          if (!cartItem.variantId) {
            throw new AppError(
              `لطفاً تنوع محصول «${product.name}» را در سبد خرید انتخاب کنید`,
              409,
            );
          }

          const variant = product.variants.find(
            (entry) => entry._id.toString() === cartItem.variantId && entry.isActive,
          );

          if (!variant) {
            throw new AppError(`تنوع انتخاب‌شده برای محصول «${product.name}» موجود نیست`, 409);
          }

          unitPrice = variant.price;
          compareAtPrice = variant.compareAtPrice ?? null;
          availableStock = variant.stock;
          variantSnapshot = {
            id: variant._id.toString(),
            name: variant.name,
            sku: variant.sku,
            attributes: variant.attributes.map((attribute) => ({
              name: attribute.name,
              value: attribute.value,
            })),
          };
        } else if (cartItem.variantId) {
          throw new AppError(`تنوع انتخاب‌شده برای محصول «${product.name}» معتبر نیست`, 409);
        }

        if (availableStock < cartItem.quantity) {
          throw new AppError(
            `موجودی محصول «${product.name}» کافی نیست؛ موجودی فعلی: ${availableStock}`,
            409,
          );
        }

        orderItems.push({
          product: product._id,
          productCode: product.productCode,
          name: product.name,
          slug: product.slug,
          image:
            product.images.find((image) => image.isPrimary)?.url ?? product.images[0]?.url ?? null,
          variant: variantSnapshot,
          quantity: cartItem.quantity,
          unitPrice,
          compareAtPrice,
          lineTotal: unitPrice * cartItem.quantity,
        });
      }

      const subtotal = orderItems.reduce((total, item) => total + item.lineTotal, 0);
      const shippingCost = 0;
      const discount = 0;
      const total = subtotal + shippingCost - discount;

      const [createdOrder] = await Order.create(
        [
          {
            user: userId,
            orderNumber,
            items: orderItems,
            shippingAddress: {
              label: address.label,
              recipientName: address.recipientName,
              mobile: address.mobile,
              province: address.province,
              city: address.city,
              postalCode: address.postalCode,
              address: address.address,
              plaque: address.plaque,
              unit: address.unit,
            },
            subtotal,
            shippingCost,
            discount,
            total,
            currency: 'TOMAN',
            status: 'pending_payment',
            payment: {
              provider: 'unconfigured',
              status: 'pending',
            },
            customerNote: input.customerNote ?? '',
          },
        ],
        { session },
      );

      createdOrderId = createdOrder._id;
      cart.items = [];
      await cart.save({ session });
    });
  } finally {
    await session.endSession();
  }

  if (!createdOrderId) {
    throw new AppError('ثبت سفارش انجام نشد', 500);
  }

  const order = await Order.findOne({
    _id: createdOrderId,
    user: userId,
  }).lean();

  if (!order) throw new AppError('سفارش ثبت شد اما دریافت آن ممکن نبود', 500);

  return order;
}

export async function getUserOrders(userId: string, page = 1, limit = 10) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));

  const [items, total] = await Promise.all([
    Order.find({ user: userId })
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    Order.countDocuments({ user: userId }),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
      hasNextPage: safePage * safeLimit < total,
      hasPreviousPage: safePage > 1,
    },
  };
}

export async function getUserOrderById(userId: string, orderId: string) {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    throw new AppError('شناسه سفارش معتبر نیست', 400);
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  }).lean();

  if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);

  return order;
}




const adminOrderStatuses = ['processing', 'shipped', 'delivered', 'cancelled'] as const;
export type AdminOrderStatus = (typeof adminOrderStatuses)[number];

export type AdminOrderFilters = {
  page?: number;
  limit?: number;
  status?: string;
  paymentStatus?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  minTotal?: number;
  maxTotal?: number;
  city?: string;
  sortBy?: 'createdAt' | 'total';
  sortOrder?: 'asc' | 'desc';
};

function escapeRegex(value: string) {
  const specialCharacters = String.fromCharCode(92) + '^$.*+?()[]{}|';
  return value.split('').map((character) =>
    specialCharacters.includes(character) ? String.fromCharCode(92) + character : character,
  ).join('');
}
export async function getAdminOrders(options: AdminOrderFilters) {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 12)));
  const filter: Record<string, unknown> = {};

  if (options.status && options.status !== 'all') filter.status = options.status;
  if (options.paymentStatus && options.paymentStatus !== 'all') {
    filter['payment.status'] = options.paymentStatus;
  }

  const andConditions: Record<string, unknown>[] = [];

  if (options.search?.trim()) {
    const escaped = escapeRegex(options.search.trim());
    const expression = new RegExp(escaped, 'i');
    const matchingUsers = await User.find({
      $or: [
        { firstName: expression },
        { lastName: expression },
        { mobile: expression },
        { email: expression },
        { $expr: { $regexMatch: { input: { $concat: [{ $ifNull: ['$firstName', ''] }, ' ', { $ifNull: ['$lastName', ''] }] }, regex: escaped, options: 'i' } } },
      ],
    }).select('_id').lean();

    const searchConditions: Record<string, unknown>[] = [
      { orderNumber: expression },
      { 'shippingAddress.mobile': expression },
      { 'shippingAddress.recipientName': expression },
      { 'items.productCode': expression },
      { 'items.name': expression },
    ];
    if (matchingUsers.length) {
      searchConditions.push({ user: { $in: matchingUsers.map((user) => user._id) } });
    }
    andConditions.push({ $or: searchConditions });
  }

  if (options.city?.trim()) {
    const escapedCity = escapeRegex(options.city.trim());
    andConditions.push({
      $or: [
        { 'shippingAddress.city': { $regex: escapedCity, $options: 'i' } },
        { 'shippingAddress.province': { $regex: escapedCity, $options: 'i' } },
      ],
    });
  }

  if (andConditions.length) filter.$and = andConditions;

  if (options.dateFrom || options.dateTo) {
    const createdAt: Record<string, Date> = {};
    if (options.dateFrom) createdAt.$gte = new Date(options.dateFrom + 'T00:00:00+03:30');
    if (options.dateTo) createdAt.$lte = new Date(options.dateTo + 'T23:59:59.999+03:30');
    filter.createdAt = createdAt;
  }

  if (options.minTotal !== undefined || options.maxTotal !== undefined) {
    const total: Record<string, number> = {};
    if (options.minTotal !== undefined) total.$gte = options.minTotal;
    if (options.maxTotal !== undefined) total.$lte = options.maxTotal;
    filter.total = total;
  }

  const sortField = options.sortBy === 'total' ? 'total' : 'createdAt';
  const sortDirection = options.sortOrder === 'asc' ? 1 : -1;
  const tehranNow = new Date(Date.now() + 210 * 60 * 1000);
  const monthStart = new Date(
    Date.UTC(tehranNow.getUTCFullYear(), tehranNow.getUTCMonth(), 1) - 210 * 60 * 1000,
  );

  const [items, total, statsResult] = await Promise.all([
    Order.find(filter)
      .sort({ [sortField]: sortDirection, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', 'firstName lastName mobile email')
      .lean(),
    Order.countDocuments(filter),
    Order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          pendingReview: {
            $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] },
          },
          inProgress: {
            $sum: { $cond: [{ $in: ['$status', ['processing', 'shipped']] }, 1, 0] },
          },
          monthlySales: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$createdAt', monthStart] }, { $eq: ['$payment.status', 'paid'] }, { $not: [{ $in: ['$status', ['cancelled', 'refunded']] }] }] },
                '$total',
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
    stats: statsResult[0] ?? {
      totalOrders: 0,
      pendingReview: 0,
      inProgress: 0,
      monthlySales: 0,
    },
  };
}

export async function getAdminOrderById(orderId: string) {
  if (!mongoose.isObjectIdOrHexString(orderId)) throw new AppError('شناسه سفارش معتبر نیست', 400);
  const order = await Order.findById(orderId).populate('user', 'firstName lastName mobile email').lean();
  if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);
  return order;
}

export async function updateAdminOrderStatus(orderId: string, status: AdminOrderStatus) {
  if (!mongoose.isObjectIdOrHexString(orderId)) throw new AppError('شناسه سفارش معتبر نیست', 400);

  const order = await Order.findById(orderId).select('status payment.status').lean();
  if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);

  const allowedNextStatuses: Record<string, string[]> = {
    paid: ['processing', 'cancelled'],
    processing: ['shipped', 'cancelled'],
    shipped: ['delivered'],
  };

  if (!allowedNextStatuses[order.status]?.includes(status)) {
    throw new AppError('تغییر وضعیت سفارش در این مرحله مجاز نیست', 409);
  }

  const updated = await Order.findByIdAndUpdate(
    orderId,
    { $set: { status } },
    { new: true, runValidators: true },
  ).populate('user', 'firstName lastName mobile email').lean();

  if (!updated) throw new AppError('سفارش موردنظر پیدا نشد', 404);
  return updated;
}
