import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import User from '@/modules/users/models/user.model';
import Address from '@/modules/addresses/models/address.model';
import Cart from '@/modules/cart/models/cart.model';
import Order from '@/modules/orders/models/order.model';

export async function getAdminUsers(options: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: 'all' | 'active' | 'inactive';
}) {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 12)));
  const filter: Record<string, unknown> = {};

  if (options.role && options.role !== 'all') filter.role = options.role;
  if (options.status === 'active') filter.isActive = true;
  if (options.status === 'inactive') filter.isActive = false;

  if (options.search?.trim()) {
    const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { firstName: { $regex: escaped, $options: 'i' } },
      { lastName: { $regex: escaped, $options: 'i' } },
      { username: { $regex: escaped, $options: 'i' } },
      { mobile: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select('firstName lastName username mobile email role isActive createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page, limit, total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

export async function updateUserStatus(
  userId: string,
  isActive: boolean,
  currentAdminId: string,
  currentAdminRole: 'admin' | 'super_admin',
) {
  if (!mongoose.isObjectIdOrHexString(userId)) throw new AppError('شناسه کاربر معتبر نیست', 400);
  if (userId === currentAdminId && !isActive) {
    throw new AppError('امکان غیرفعال کردن حساب کاربری خودتان وجود ندارد', 400);
  }

  const targetUser = await User.findById(userId).select('role').lean();
  if (!targetUser) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  if (!isActive && targetUser.role !== 'customer' && currentAdminRole !== 'super_admin') {
    throw new AppError('فقط مدیر ارشد می‌تواند حساب مدیران را غیرفعال کند', 403);
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { isActive } },
    { new: true, runValidators: true },
  )
    .select('firstName lastName username mobile email role isActive createdAt')
    .lean();

  if (!user) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  return user;
}


export async function getAdminUserDetails(userId: string) {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  const user = await User.findById(userId)
    .select('firstName lastName username mobile email role isActive createdAt updatedAt')
    .lean();

  if (!user) throw new AppError('کاربر موردنظر پیدا نشد', 404);

  const [addresses, cart, totalOrders, deliveredOrders, paidAmount, latestOrder] =
    await Promise.all([
      Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 }).lean(),
      Cart.findOne({ user: userId })
        .select('items createdAt updatedAt')
        .populate({
          path: 'items.product',
          select: 'name slug productCode images price compareAtPrice hasVariants variants',
        })
        .lean(),
      Order.countDocuments({ user: userId }),
      Order.countDocuments({ user: userId, status: 'delivered' }),
      Order.aggregate([
        {
          $match: {
            user: new mongoose.Types.ObjectId(userId),
            'payment.status': 'paid',
          },
        },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.findOne({ user: userId })
        .select('orderNumber status total currency createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

  return {
    user,
    addresses,
    cart: cart
      ? {
          items: cart.items,
          itemCount: cart.items.reduce((total, item) => total + item.quantity, 0),
          updatedAt: cart.updatedAt,
        }
      : { items: [], itemCount: 0, updatedAt: null },
    orderStats: {
      totalOrders,
      deliveredOrders,
      totalPaidAmount: paidAmount[0]?.total ?? 0,
      currency: 'TOMAN',
      latestOrder,
    },
  };
}


export async function getAdminUserOrders(userId: string, page = 1, limit = 10) {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  const userExists = await User.exists({ _id: userId });
  if (!userExists) throw new AppError('کاربر موردنظر پیدا نشد', 404);

  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const filter = { user: new mongoose.Types.ObjectId(userId) };

  const [items, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .select('orderNumber items shippingAddress subtotal shippingCost discount total currency status payment createdAt updatedAt')
      .lean(),
    Order.countDocuments(filter),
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
