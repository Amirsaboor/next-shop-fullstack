import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import User from '@/modules/users/models/user.model';
import Address from '@/modules/addresses/models/address.model';
import Cart from '@/modules/cart/models/cart.model';
import Order from '@/modules/orders/models/order.model';
import { hashPassword } from '@/lib/auth/password';

export async function getAdminUsers(options: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: 'all' | 'active' | 'inactive';
  currentAdminRole: 'admin' | 'super_admin';
}) {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 12)));
  const filter: Record<string, unknown> = { deletedAt: null };

  if (options.currentAdminRole !== 'super_admin') {
    filter.role = options.role === 'all' || options.role === 'customer' || !options.role ? 'customer' : '__restricted__';
  } else if (options.role && options.role !== 'all') {
    filter.role = options.role;
  }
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

  const targetUser = await User.findOne({ _id: userId, deletedAt: null }).select('role').lean();
  if (!targetUser) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  if (currentAdminRole !== 'super_admin' && targetUser.role !== 'customer') {
    throw new AppError('مدیر عادی فقط می‌تواند حساب مشتریان را مدیریت کند', 403);
  }

  const user = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $set: { isActive } },
    { new: true, runValidators: true },
  )
    .select('firstName lastName username mobile email role isActive createdAt')
    .lean();

  if (!user) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  return user;
}


export async function getAdminUserDetails(userId: string, currentAdminRole: 'admin' | 'super_admin') {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  const user = await User.findOne({ _id: userId, deletedAt: null })
    .select('firstName lastName username mobile email role isActive createdAt updatedAt')
    .lean();

  if (!user) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  if (currentAdminRole !== 'super_admin' && user.role !== 'customer') {
    throw new AppError('دسترسی به اطلاعات حساب مدیران فقط برای مدیر ارشد مجاز است', 403);
  }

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
            status: { $nin: ['cancelled', 'refunded'] },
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
          itemCount: cart.items.reduce((total: number, item: { quantity: number }) => total + item.quantity, 0),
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


export async function getAdminUserOrders(userId: string, page = 1, limit = 10, currentAdminRole: 'admin' | 'super_admin' = 'admin') {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  const targetUser = await User.findOne({ _id: userId, deletedAt: null }).select('role').lean();
  if (!targetUser) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  if (currentAdminRole !== 'super_admin' && targetUser.role !== 'customer') {
    throw new AppError('دسترسی به سفارش‌های حساب مدیران فقط برای مدیر ارشد مجاز است', 403);
  }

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


type AdminUserInput = {
  firstName: string;
  lastName: string;
  username: string;
  mobile: string;
  email: string;
  password?: string;
  role?: 'customer' | 'admin' | 'super_admin';
  isActive?: boolean;
};

function normalizeAdminUserInput(input: AdminUserInput) {
  return {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    username: input.username.trim().toLowerCase(),
    mobile: input.mobile.replace(/[\s-]/g, ''),
    email: input.email.trim().toLowerCase(),
  };
}

async function ensureUniqueUserFields(
  fields: ReturnType<typeof normalizeAdminUserInput>,
  excludedUserId?: string,
) {
  const conditions = [
    { username: fields.username },
    { email: fields.email },
    { mobile: fields.mobile },
  ];
  const existingUser = await User.findOne({
    ...(excludedUserId ? { _id: { $ne: excludedUserId } } : {}),
    $or: conditions,
  }).select('username email mobile').lean();

  if (!existingUser) return;

  if (existingUser.username === fields.username) {
    throw new AppError('این نام کاربری قبلاً ثبت شده است', 409);
  }
  if (existingUser.email === fields.email) {
    throw new AppError('این ایمیل قبلاً ثبت شده است', 409);
  }
  throw new AppError('این شماره موبایل قبلاً ثبت شده است', 409);
}

export async function createAdminUser(
  input: AdminUserInput & { password: string },
  currentAdminRole: 'admin' | 'super_admin',
) {
  const fields = normalizeAdminUserInput(input);
  const role = input.role ?? 'customer';

  if (role === 'super_admin' && currentAdminRole !== 'super_admin') {
    throw new AppError('فقط مدیر ارشد می‌تواند مدیر ارشد جدید ایجاد کند', 403);
  }

  if (
    fields.firstName.length < 2 || fields.firstName.length > 60 ||
    fields.lastName.length < 2 || fields.lastName.length > 60 ||
    !/^[a-zA-Z0-9_.-]{3,30}$/.test(fields.username) ||
    !/^09\d{9}$/.test(fields.mobile) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) ||
    input.password.length < 8 || input.password.length > 128
  ) {
    throw new AppError('اطلاعات واردشده معتبر نیست', 400);
  }

  await ensureUniqueUserFields(fields);
  const passwordHash = await hashPassword(input.password);
  const user = await User.create({ ...fields, passwordHash, role });

  return User.findById(user._id)
    .select('firstName lastName username mobile email role isActive createdAt')
    .lean();
}

export async function updateAdminUser(
  userId: string,
  input: AdminUserInput,
  currentAdminId: string,
  currentAdminRole: 'admin' | 'super_admin',
) {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  const targetUser = await User.findOne({ _id: userId, deletedAt: null }).select('role').lean();
  if (!targetUser) throw new AppError('کاربر موردنظر پیدا نشد', 404);

  if (currentAdminRole !== 'super_admin' && targetUser.role !== 'customer') {
    throw new AppError('مدیر عادی فقط می‌تواند اطلاعات مشتریان را ویرایش کند', 403);
  }

  if (input.role === 'super_admin' && currentAdminRole !== 'super_admin') {
    throw new AppError('فقط مدیر ارشد می‌تواند نقش مدیر ارشد را اختصاص دهد', 403);
  }

  if (input.isActive === false && userId === currentAdminId) {
    throw new AppError('امکان غیرفعال کردن حساب کاربری خودتان وجود ندارد', 400);
  }

  if (input.isActive === false && targetUser.role !== 'customer' && currentAdminRole !== 'super_admin') {
    throw new AppError('فقط مدیر ارشد می‌تواند حساب مدیران را غیرفعال کند', 403);
  }

  if (userId === currentAdminId && input.role && input.role !== targetUser.role) {
    throw new AppError('امکان تغییر نقش حساب خودتان وجود ندارد', 400);
  }

  const fields = normalizeAdminUserInput(input);
  if (
    fields.firstName.length < 2 || fields.firstName.length > 60 ||
    fields.lastName.length < 2 || fields.lastName.length > 60 ||
    !/^[a-zA-Z0-9_.-]{3,30}$/.test(fields.username) ||
    !/^09\d{9}$/.test(fields.mobile) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)
  ) {
    throw new AppError('اطلاعات واردشده معتبر نیست', 400);
  }

  await ensureUniqueUserFields(fields, userId);

  const update: Record<string, unknown> = { ...fields };
  if (input.role) update.role = input.role;
  if (typeof input.isActive === 'boolean') update.isActive = input.isActive;

  const user = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $set: update },
    { new: true, runValidators: true },
  ).select('firstName lastName username mobile email role isActive createdAt updatedAt').lean();

  if (!user) throw new AppError('کاربر موردنظر پیدا نشد', 404);
  return user;
}


export async function deleteAdminUser(
  userId: string,
  currentAdminId: string,
  currentAdminRole: 'admin' | 'super_admin',
) {
  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new AppError('شناسه کاربر معتبر نیست', 400);
  }

  if (userId === currentAdminId) {
    throw new AppError('امکان حذف حساب کاربری خودتان وجود ندارد', 400);
  }

  const targetUser = await User.findOne({ _id: userId, deletedAt: null })
    .select('role')
    .lean();

  if (!targetUser) {
    throw new AppError('کاربر موردنظر پیدا نشد یا قبلاً حذف شده است', 404);
  }

  if (targetUser.role !== 'customer' && currentAdminRole !== 'super_admin') {
    throw new AppError('فقط مدیر ارشد می‌تواند حساب مدیران را حذف کند', 403);
  }

  const deletedUser = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $set: { isActive: false, deletedAt: new Date() } },
    { new: true, runValidators: true },
  ).select('_id deletedAt').lean();

  if (!deletedUser) {
    throw new AppError('کاربر موردنظر پیدا نشد یا قبلاً حذف شده است', 404);
  }

  return { id: deletedUser._id.toString(), deletedAt: deletedUser.deletedAt };
}
