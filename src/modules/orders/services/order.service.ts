import 'server-only';

import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import Address from '@/modules/addresses/models/address.model';
import Cart from '@/modules/cart/models/cart.model';
import Order from '@/modules/orders/models/order.model';
import InventoryBalance from '@/modules/inventory/models/inventory-balance.model';
import InventoryMovement from '@/modules/inventory/models/inventory-movement.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
import Shipment from '@/modules/orders/models/shipment.model';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import Warehouse from '@/modules/inventory/models/warehouse.model';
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

type AllocatableBalance = {
  quantity: number;
  reserved: number;
  warehouse: {
    _id: mongoose.Types.ObjectId;
    isActive: boolean;
    city: string;
    province: string;
    priority: number;
  };
};

function normalizeLocation(value: string) {
  return value.trim().replace(/\u064A/g, '\u06CC').replace(/\u0643/g, '\u06A9').toLocaleLowerCase('fa-IR');
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const session = await mongoose.startSession();
  const orderNumber = createOrderNumber();
  let createdOrderId: mongoose.Types.ObjectId | null = null;
  const configuredMinutes = Number(process.env.INVENTORY_RESERVATION_MINUTES ?? 15);
  const reservationMinutes =
    Number.isSafeInteger(configuredMinutes) && configuredMinutes > 0 && configuredMinutes <= 1440
      ? configuredMinutes
      : 15;

  try {
    await session.withTransaction(async () => {
      const [cart, address] = await Promise.all([
        Cart.findOne({ user: userId }).session(session),
        Address.findOne({ _id: input.addressId, user: userId }).session(session),
      ]);

      if (!address) throw new AppError('آدرس انتخاب‌شده پیدا نشد', 404);
      if (!cart || cart.items.length === 0) throw new AppError('سبد خرید شما خالی است', 400);

      const orderItems = [];
      const allocationPlans: Array<Array<{ warehouse: mongoose.Types.ObjectId; quantity: number }>> = [];

      for (const cartItem of cart.items) {
        const product = (await Product.findOne({ _id: cartItem.product, isActive: true })
          .session(session)
          .lean()) as OrderProduct | null;

        if (!product) {
          throw new AppError('یکی از محصولات سبد خرید دیگر قابل سفارش نیست؛ سبد را بررسی کنید', 409);
        }

        let unitPrice = product.price;
        let compareAtPrice = product.compareAtPrice ?? null;
        let variantSnapshot = {
          id: null as string | null,
          name: null as string | null,
          sku: null as string | null,
          attributes: [] as Array<{ name: string; value: string }>,
        };
        let variantObjectId: mongoose.Types.ObjectId | null = null;

        if (product.hasVariants) {
          if (!cartItem.variantId) {
            throw new AppError(`لطفاً تنوع محصول «${product.name}» را در سبد خرید انتخاب کنید`, 409);
          }
          const variant = product.variants.find(
            (entry) => entry._id.toString() === cartItem.variantId && entry.isActive,
          );
          if (!variant) {
            throw new AppError(`تنوع انتخاب‌شده برای محصول «${product.name}» موجود نیست`, 409);
          }

          variantObjectId = variant._id;
          unitPrice = variant.price;
          compareAtPrice = variant.compareAtPrice ?? null;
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

        const balances = (await InventoryBalance.find({
          product: product._id,
          variant: variantObjectId,
        })
          .populate('warehouse', '_id isActive city province priority')
          .session(session)
          .lean()) as unknown as AllocatableBalance[];

        const customerCity = normalizeLocation(address.city);
        const customerProvince = normalizeLocation(address.province);
        const eligibleBalances = balances
          .filter((balance) => balance.warehouse?.isActive && balance.quantity - balance.reserved > 0)
          .sort((a, b) => {
            const rank = (warehouse: AllocatableBalance['warehouse']) => {
              const city = normalizeLocation(warehouse.city);
              const province = normalizeLocation(warehouse.province);
              if (city === customerCity) return 0;
              if (province === customerProvince) return 1;
              return 2;
            };
            return rank(a.warehouse) - rank(b.warehouse) ||
              a.warehouse.priority - b.warehouse.priority ||
              (b.quantity - b.reserved) - (a.quantity - a.reserved);
          });

        let remaining = cartItem.quantity;
        const allocations: Array<{ warehouse: mongoose.Types.ObjectId; quantity: number }> = [];
        for (const balance of eligibleBalances) {
          if (remaining <= 0) break;
          const available = balance.quantity - balance.reserved;
          const allocated = Math.min(available, remaining);
          if (allocated > 0) {
            allocations.push({ warehouse: balance.warehouse._id, quantity: allocated });
            remaining -= allocated;
          }
        }

        if (remaining > 0) {
          const totalAvailable = eligibleBalances.reduce(
            (sum, balance) => sum + balance.quantity - balance.reserved,
            0,
          );
          throw new AppError(
            totalAvailable === 0
              ? `موجودی انبار برای محصول «${product.name}» ثبت نشده یا به پایان رسیده است`
              : `موجودی آزاد محصول «${product.name}» کافی نیست؛ موجودی قابل فروش: ${totalAvailable}`,
            409,
          );
        }

        allocationPlans.push(allocations);
        orderItems.push({
          product: product._id,
          productCode: product.productCode,
          name: product.name,
          slug: product.slug,
          image: product.images.find((image) => image.isPrimary)?.url ?? product.images[0]?.url ?? null,
          variant: variantSnapshot,
          quantity: cartItem.quantity,
          unitPrice,
          compareAtPrice,
          lineTotal: unitPrice * cartItem.quantity,
          allocations: [],
        });
      }

      const subtotal = orderItems.reduce((total, item) => total + item.lineTotal, 0);
      const shippingCost = 0;
      const discount = 0;
      const total = subtotal + shippingCost - discount;

      const [createdOrder] = await Order.create(
        [{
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
          payment: { provider: 'unconfigured', status: 'pending' },
          customerNote: input.customerNote ?? '',
        }],
        { session },
      );

      const expiresAt = new Date(Date.now() + reservationMinutes * 60 * 1000);

      for (let itemIndex = 0; itemIndex < orderItems.length; itemIndex += 1) {
        const item = orderItems[itemIndex];
        const variantId = item.variant.id;
        const variant = variantId ? new mongoose.Types.ObjectId(variantId) : null;

        for (const allocation of allocationPlans[itemIndex]) {
          const balance = await InventoryBalance.findOneAndUpdate(
            {
              warehouse: allocation.warehouse,
              product: item.product,
              variant,
              $expr: {
                $gte: [
                  { $subtract: ['$quantity', '$reserved'] },
                  allocation.quantity,
                ],
              },
            },
            { $inc: { reserved: allocation.quantity } },
            { new: true, session },
          );

          if (!balance) {
            throw new AppError('موجودی کالا هم‌زمان تغییر کرده است؛ لطفاً سفارش را دوباره ثبت کنید', 409);
          }

          await InventoryReservation.create(
            [{
              order: createdOrder._id,
              orderItemIndex: itemIndex,
              warehouse: allocation.warehouse,
              product: item.product,
              variant,
              quantity: allocation.quantity,
              status: 'active',
              expiresAt,
            }],
            { session },
          );

          await InventoryMovement.create(
            [{
              warehouse: allocation.warehouse,
              product: item.product,
              variant,
              type: 'reservation',
              quantity: allocation.quantity,
              balanceBefore: balance.quantity,
              balanceAfter: balance.quantity,
              referenceType: 'order',
              referenceId: createdOrder._id,
              note: `رزرو سفارش ${orderNumber}`,
            }],
            { session },
          );

          createdOrder.items[itemIndex].allocations.push({
            warehouse: allocation.warehouse,
            quantity: allocation.quantity,
          });
        }
      }

      const shipmentGroups = new Map<string, {
        warehouse: mongoose.Types.ObjectId;
        items: Array<{ orderItemIndex: number; product: mongoose.Types.ObjectId; variant: mongoose.Types.ObjectId | null; quantity: number }>;
      }>();

      for (let itemIndex = 0; itemIndex < orderItems.length; itemIndex += 1) {
        const item = orderItems[itemIndex];
        const variantId = item.variant.id;
        const variant = variantId ? new mongoose.Types.ObjectId(variantId) : null;

        for (const allocation of allocationPlans[itemIndex]) {
          const key = allocation.warehouse.toString();
          const group = shipmentGroups.get(key) ?? { warehouse: allocation.warehouse, items: [] };
          group.items.push({
            orderItemIndex: itemIndex,
            product: item.product,
            variant,
            quantity: allocation.quantity,
          });
          shipmentGroups.set(key, group);
        }
      }

      const shipmentDocuments = Array.from(shipmentGroups.values()).map((group) => ({
        shipmentNumber: 'SHP-' + orderNumber.slice(4) + '-' + randomBytes(2).toString('hex').toUpperCase(),
        order: createdOrder._id,
        warehouse: group.warehouse,
        items: group.items,
        status: 'pending',
      }));
      if (shipmentDocuments.length > 0) {
        await Shipment.create(shipmentDocuments, { session });
      }

      await createdOrder.save({ session });
      createdOrderId = createdOrder._id;
      cart.items = [];
      await cart.save({ session });
    });
  } finally {
    await session.endSession();
  }

  if (!createdOrderId) throw new AppError('ثبت سفارش انجام نشد', 500);

  const order = await Order.findOne({ _id: createdOrderId, user: userId }).lean();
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
            $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] },
          },
          inProgress: {
            $sum: { $cond: [{ $eq: ['$status', 'shipped'] }, 1, 0] },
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
  const [order, shipments, paymentAttempts] = await Promise.all([
    Order.findById(orderId).populate('user', 'firstName lastName mobile email').lean(),
    Shipment.find({ order: orderId })
      .sort({ createdAt: 1 })
      .populate('warehouse', 'name code city province')
      .populate('items.product', 'name productCode')
      .lean(),
    PaymentAttempt.find({ order: orderId })
      .sort({ createdAt: -1 })
      .select('methodSnapshot amount currency status proofUrl txid network trackingCode createdAt submittedAt verifiedAt paidAt')
      .lean(),
  ]);
  if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);
  return {
    ...order,
    shipments,
    paymentAttempts: paymentAttempts.map((attempt) => ({
      ...attempt,
      amount: attempt.amount.toString(),
    })),
  };
}


export type AdminOrderEditInput = {
  shippingAddress?: Partial<{
    label: string;
    recipientName: string;
    mobile: string;
    province: string;
    city: string;
    postalCode: string;
    address: string;
    plaque: string;
    unit: string;
  }>;
  customerNote?: string;
  allocations?: Array<{
    orderItemIndex: number;
    items: Array<{ warehouseId: string; quantity: number }>;
  }>;
};

export async function updateAdminOrderDetails(orderId: string, input: AdminOrderEditInput) {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    throw new AppError('شناسه سفارش معتبر نیست', 400);
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);
      if (['cancelled', 'refunded', 'delivered', 'shipped'].includes(order.status)) {
        throw new AppError('ویرایش این سفارش در وضعیت فعلی مجاز نیست', 409);
      }

      if (input.shippingAddress) {
        const existingShipments = await Shipment.find({ order: order._id }).session(session);
        if (existingShipments.some((shipment) => shipment.status !== 'pending')) {
          throw new AppError('پس از شروع ارسال، نشانی گیرنده قابل تغییر نیست', 409);
        }
        Object.assign(order.shippingAddress, input.shippingAddress);
      }
      if (input.customerNote !== undefined) {
        order.customerNote = input.customerNote;
      }

      if (input.allocations) {
        const shipments = await Shipment.find({ order: order._id }).session(session);
        if (shipments.some((shipment) => shipment.status !== 'pending')) {
          throw new AppError('پس از شروع ارسال، جابه‌جایی انبارهای سفارش مجاز نیست', 409);
        }
        if (shipments.some((shipment) => shipment.status === 'cancelled')) {
          throw new AppError('سفارش دارای محموله لغوشده است و امکان بازتخصیص خودکار ندارد', 409);
        }

        const reservations = await InventoryReservation.find({
          order: order._id,
          status: { $in: ['active', 'confirmed'] },
        }).session(session);
        if (reservations.length === 0) {
          throw new AppError('برای این سفارش رزرو فعالی پیدا نشد؛ جابه‌جایی انبار امن نیست', 409);
        }

        const allocationByIndex = new Map<number, Map<string, number>>();
        for (const itemPlan of input.allocations) {
          if (!Number.isInteger(itemPlan.orderItemIndex) ||
              itemPlan.orderItemIndex < 0 ||
              itemPlan.orderItemIndex >= order.items.length ||
              allocationByIndex.has(itemPlan.orderItemIndex)) {
            throw new AppError('ساختار تخصیص انبارها معتبر نیست', 400);
          }
          const warehouseQuantities = new Map<string, number>();
          for (const allocation of itemPlan.items) {
            if (!mongoose.isObjectIdOrHexString(allocation.warehouseId) ||
                !Number.isSafeInteger(allocation.quantity) ||
                allocation.quantity < 1 ||
                warehouseQuantities.has(allocation.warehouseId)) {
              throw new AppError('مقادیر تخصیص انبار معتبر نیستند', 400);
            }
            warehouseQuantities.set(allocation.warehouseId, allocation.quantity);
          }
          allocationByIndex.set(itemPlan.orderItemIndex, warehouseQuantities);
        }

        if (allocationByIndex.size !== order.items.length) {
          throw new AppError('تخصیص انبار باید برای تمام اقلام سفارش مشخص شود', 400);
        }

        const warehouseIds = Array.from(new Set(
          Array.from(allocationByIndex.values()).flatMap((quantities) => Array.from(quantities.keys()))
        ));
        const warehouses = await Warehouse.find({
          _id: { $in: warehouseIds },
          isActive: true,
        }).select('_id').session(session).lean();
        if (warehouses.length !== warehouseIds.length) {
          throw new AppError('یکی از انبارهای انتخاب‌شده فعال یا معتبر نیست', 409);
        }

        for (let itemIndex = 0; itemIndex < order.items.length; itemIndex += 1) {
          const desired = allocationByIndex.get(itemIndex);
          if (!desired) throw new AppError('تخصیص یکی از اقلام سفارش مشخص نشده است', 400);
          const allocatedQuantity = Array.from(desired.values()).reduce((sum, quantity) => sum + quantity, 0);
          if (allocatedQuantity !== order.items[itemIndex].quantity) {
            throw new AppError('مجموع تخصیص انبارها باید با تعداد هر قلم سفارش برابر باشد', 400);
          }
        }

        const targetStatus = order.status === 'pending_payment' && order.payment.status !== 'paid' ? 'active' : 'confirmed';
        const now = new Date();

        for (let itemIndex = 0; itemIndex < order.items.length; itemIndex += 1) {
          const item = order.items[itemIndex];
          const variantId = item.variant?.id;
          const variant = variantId && mongoose.isObjectIdOrHexString(variantId)
            ? new mongoose.Types.ObjectId(variantId)
            : null;
          const desired = allocationByIndex.get(itemIndex)!;

          const existingForItem = await InventoryReservation.find({
            order: order._id,
            orderItemIndex: itemIndex,
          }).session(session);

          const existingByWarehouse = new Map(
            existingForItem.map((reservation) => [reservation.warehouse.toString(), reservation])
          );

          const allWarehouseIds = new Set([
            ...existingByWarehouse.keys(),
            ...desired.keys(),
          ]);

          for (const warehouseId of allWarehouseIds) {
            const existing = existingByWarehouse.get(warehouseId);
            const oldQuantity = existing && ['active', 'confirmed'].includes(existing.status)
              ? existing.quantity
              : 0;
            const newQuantity = desired.get(warehouseId) ?? 0;
            const delta = newQuantity - oldQuantity;
            const warehouseObjectId = new mongoose.Types.ObjectId(warehouseId);

            if (delta > 0) {
              const balance = await InventoryBalance.findOneAndUpdate(
                {
                  warehouse: warehouseObjectId,
                  product: item.product,
                  variant,
                  $expr: { $gte: [{ $subtract: ['$quantity', '$reserved'] }, delta] },
                },
                { $inc: { reserved: delta } },
                { new: true, session },
              );
              if (!balance) {
                throw new AppError('موجودی آزاد انبار انتخاب‌شده برای این تخصیص کافی نیست', 409);
              }
              await InventoryMovement.create([{
                warehouse: warehouseObjectId,
                product: item.product,
                variant,
                type: 'reservation',
                quantity: delta,
                balanceBefore: balance.quantity,
                balanceAfter: balance.quantity,
                referenceType: 'order',
                referenceId: order._id,
                note: 'افزایش رزرو در بازتخصیص سفارش ' + order.orderNumber,
              }], { session });
            } else if (delta < 0) {
              const releaseQuantity = Math.abs(delta);
              const balance = await InventoryBalance.findOneAndUpdate(
                {
                  warehouse: warehouseObjectId,
                  product: item.product,
                  variant,
                  reserved: { $gte: releaseQuantity },
                },
                { $inc: { reserved: -releaseQuantity } },
                { new: true, session },
              );
              if (!balance) {
                throw new AppError('آزادسازی رزرو قبلی ممکن نشد؛ موجودی انبار با رزروها سازگار نیست', 409);
              }
              await InventoryMovement.create([{
                warehouse: warehouseObjectId,
                product: item.product,
                variant,
                type: 'reservation_release',
                quantity: releaseQuantity,
                balanceBefore: balance.quantity,
                balanceAfter: balance.quantity,
                referenceType: 'order',
                referenceId: order._id,
                note: 'آزادسازی رزرو در بازتخصیص سفارش ' + order.orderNumber,
              }], { session });
            }

            if (newQuantity > 0) {
              if (existing) {
                existing.quantity = newQuantity;
                existing.status = targetStatus;
                existing.releasedAt = null;
                existing.expiredAt = null;
                if (targetStatus === 'confirmed') existing.confirmedAt = existing.confirmedAt ?? now;
                await existing.save({ session });
              } else {
                await InventoryReservation.create([{
                  order: order._id,
                  orderItemIndex: itemIndex,
                  warehouse: warehouseObjectId,
                  product: item.product,
                  variant,
                  quantity: newQuantity,
                  status: targetStatus,
                  expiresAt: reservations[0]?.expiresAt ?? new Date(Date.now() + 15 * 60 * 1000),
                  confirmedAt: targetStatus === 'confirmed' ? now : null,
                }], { session });
              }
            } else if (existing && ['active', 'confirmed'].includes(existing.status)) {
              existing.status = 'released';
              existing.releasedAt = now;
              await existing.save({ session });
            }
          }

          item.allocations = Array.from(desired.entries()).map(([warehouseId, quantity]) => ({
            warehouse: new mongoose.Types.ObjectId(warehouseId),
            quantity,
          }));
        }

        await Shipment.deleteMany({ order: order._id, status: 'pending' }, { session });

        const shipmentGroups = new Map<string, {
          warehouse: mongoose.Types.ObjectId;
          items: Array<{
            orderItemIndex: number;
            product: mongoose.Types.ObjectId;
            variant: mongoose.Types.ObjectId | null;
            quantity: number;
          }>;
        }>();

        for (let itemIndex = 0; itemIndex < order.items.length; itemIndex += 1) {
          const item = order.items[itemIndex];
          const variantId = item.variant?.id;
          const variant = variantId && mongoose.isObjectIdOrHexString(variantId)
            ? new mongoose.Types.ObjectId(variantId)
            : null;
          for (const allocation of item.allocations) {
            const warehouseId = allocation.warehouse.toString();
            const group = shipmentGroups.get(warehouseId) ?? {
              warehouse: allocation.warehouse,
              items: [] as Array<{
                orderItemIndex: number;
                product: mongoose.Types.ObjectId;
                variant: mongoose.Types.ObjectId | null;
                quantity: number;
              }>,
            };
            group.items.push({
              orderItemIndex: itemIndex,
              product: item.product,
              variant,
              quantity: allocation.quantity,
            });
            shipmentGroups.set(warehouseId, group);
          }
        }

        const shipmentDocuments = Array.from(shipmentGroups.values()).map((group) => ({
          shipmentNumber: 'SHP-' + order.orderNumber.slice(4) + '-' + randomBytes(2).toString('hex').toUpperCase(),
          order: order._id,
          warehouse: group.warehouse,
          items: group.items,
          status: 'pending',
        }));
        if (shipmentDocuments.length) {
          await Shipment.create(shipmentDocuments, { session });
        }
      }

      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }

  return getAdminOrderById(orderId);
}

export type AdminShipmentStatus = 'shipped' | 'delivered';

export async function updateShipmentStatus(
  orderId: string,
  shipmentId: string,
  status: AdminShipmentStatus,
  trackingCode: string,
  handledBy: string,
) {
  if (
    !mongoose.isObjectIdOrHexString(orderId) ||
    !mongoose.isObjectIdOrHexString(shipmentId) ||
    !mongoose.isObjectIdOrHexString(handledBy)
  ) {
    throw new AppError('شناسه سفارش، محموله یا مدیر معتبر نیست', 400);
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [order, shipment] = await Promise.all([
        Order.findById(orderId).session(session),
        Shipment.findOne({ _id: shipmentId, order: orderId }).session(session),
      ]);
      if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);
      if (!shipment) throw new AppError('محموله موردنظر پیدا نشد', 404);
      if (order.status === 'cancelled') throw new AppError('سفارش لغو شده و امکان تغییر محموله وجود ندارد', 409);

      const now = new Date();
      if (status === 'shipped') {
        if (shipment.status !== 'pending') throw new AppError('این محموله قبلاً از مرحله آماده‌سازی عبور کرده است', 409);
        if (order.status !== 'processing') throw new AppError('سفارش هنوز آماده ارسال نیست', 409);

        const reservations = await InventoryReservation.find({
          order: order._id,
          warehouse: shipment.warehouse,
          status: 'confirmed',
        }).session(session);

        if (reservations.length !== shipment.items.length) {
          throw new AppError('رزروهای این محموله با اقلام ثبت‌شده مطابقت ندارند', 409);
        }

        const shipmentItems = shipment.items as Array<{
          orderItemIndex: number;
          product: mongoose.Types.ObjectId;
          variant: mongoose.Types.ObjectId | null;
          quantity: number;
        }>;

        for (const reservation of reservations) {
          const matchingItem = shipmentItems.find((item) =>
            item.orderItemIndex === reservation.orderItemIndex &&
            item.product.toString() === reservation.product.toString() &&
            (item.variant?.toString() ?? '') === (reservation.variant?.toString() ?? '') &&
            item.quantity === reservation.quantity,
          );
          if (!matchingItem) throw new AppError('جزئیات رزرو با محموله مطابقت ندارد', 409);

          const balance = await InventoryBalance.findOneAndUpdate(
            {
              warehouse: reservation.warehouse,
              product: reservation.product,
              variant: reservation.variant,
              quantity: { $gte: reservation.quantity },
              reserved: { $gte: reservation.quantity },
            },
            { $inc: { quantity: -reservation.quantity, reserved: -reservation.quantity } },
            { new: true, session },
          );
          if (!balance) throw new AppError('موجودی رزروشده این محموله با وضعیت انبار سازگار نیست', 409);

          await InventoryMovement.create([{
            warehouse: reservation.warehouse,
            product: reservation.product,
            variant: reservation.variant,
            type: 'sale',
            quantity: reservation.quantity,
            balanceBefore: balance.quantity + reservation.quantity,
            balanceAfter: balance.quantity,
            referenceType: 'order',
            referenceId: order._id,
            note: 'ارسال محموله ' + shipment.shipmentNumber,
            performedBy: new mongoose.Types.ObjectId(handledBy),
          }], { session });

          reservation.status = 'consumed';
          reservation.consumedAt = now;
          await reservation.save({ session });
        }

        shipment.status = 'shipped';
        shipment.shippedAt = now;
      } else {
        if (shipment.status !== 'shipped') throw new AppError('ابتدا باید محموله ارسال شود', 409);
        shipment.status = 'delivered';
        shipment.deliveredAt = now;
      }

      shipment.trackingCode = trackingCode.trim() || shipment.trackingCode;
      shipment.handledBy = new mongoose.Types.ObjectId(handledBy);
      await shipment.save({ session });

      const allShipments = await Shipment.find({ order: order._id }).session(session);
      if (allShipments.length > 0 && allShipments.every((item) => item.status === 'delivered')) {
        order.status = 'delivered';
      } else if (allShipments.length > 0 && allShipments.every((item) => ['shipped', 'delivered'].includes(item.status))) {
        order.status = 'shipped';
      } else {
        order.status = 'processing';
      }
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }

  return getAdminOrderById(orderId);
}

export async function updateAdminOrderStatus(orderId: string, status: AdminOrderStatus, handledBy?: string) {
  if (!mongoose.isObjectIdOrHexString(orderId)) throw new AppError('شناسه سفارش معتبر نیست', 400);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);

      const allowedNextStatuses: Record<string, string[]> = {
        pending_payment: ['cancelled'],
        paid: ['processing', 'cancelled'],
        processing: ['shipped', 'cancelled'],
        shipped: ['delivered'],
      };
      if (!allowedNextStatuses[order.status]?.includes(status)) {
        throw new AppError('تغییر وضعیت سفارش در این مرحله مجاز نیست', 409);
      }
      if (status === 'cancelled' && order.payment.status === 'paid') {
        throw new AppError('سفارش پرداخت‌شده را نمی‌توان بدون ثبت بازپرداخت لغو کرد؛ ابتدا فرایند بازپرداخت باید تکمیل شود', 409);
      }

      if (status === 'shipped') {
        const shipments = await Shipment.find({ order: order._id }).session(session);
        if (shipments.length > 0) {
          if (shipments.some((shipment) => !['shipped', 'delivered'].includes(shipment.status))) {
            throw new AppError('ابتدا باید تمام محموله‌های انبارها ارسال شوند', 409);
          }
        } else {
          const reservations = await InventoryReservation.find({
            order: order._id,
            status: 'confirmed',
          }).session(session);

          for (const reservation of reservations) {
          const balance = await InventoryBalance.findOneAndUpdate(
            {
              warehouse: reservation.warehouse,
              product: reservation.product,
              variant: reservation.variant,
              quantity: { $gte: reservation.quantity },
              reserved: { $gte: reservation.quantity },
            },
            { $inc: { quantity: -reservation.quantity, reserved: -reservation.quantity } },
            { new: true, session },
          );
          if (!balance) throw new AppError('موجودی رزروشده سفارش با وضعیت انبار سازگار نیست', 409);

          await InventoryMovement.create([{
            warehouse: reservation.warehouse,
            product: reservation.product,
            variant: reservation.variant,
            type: 'sale',
            quantity: reservation.quantity,
            balanceBefore: balance.quantity + reservation.quantity,
            balanceAfter: balance.quantity,
            referenceType: 'order',
            referenceId: order._id,
            note: 'خروج کالا بابت ارسال سفارش ' + order.orderNumber,
          }], { session });

          reservation.status = 'consumed';
          reservation.consumedAt = new Date();
          await reservation.save({ session });
          }
        }
      }

      if (status === 'delivered') {
        const shipments = await Shipment.find({ order: order._id }).session(session);
        if (shipments.length > 0 && shipments.some((shipment) => shipment.status !== 'delivered')) {
          throw new AppError('تحویل سفارش پس از تحویل تمام محموله‌ها ثبت می‌شود', 409);
        }
      }

      if (status === 'cancelled') {
        const existingShipments = await Shipment.find({ order: order._id }).session(session);
        if (existingShipments.some((shipment) => ['shipped', 'delivered'].includes(shipment.status))) {
          throw new AppError('حداقل یک محموله ارسال شده است؛ لغو کامل سفارش مجاز نیست', 409);
        }

        const reservations = await InventoryReservation.find({
          order: order._id,
          status: { $in: ['active', 'confirmed'] },
        }).session(session);

        for (const reservation of reservations) {
          const balance = await InventoryBalance.findOneAndUpdate(
            {
              warehouse: reservation.warehouse,
              product: reservation.product,
              variant: reservation.variant,
              reserved: { $gte: reservation.quantity },
            },
            { $inc: { reserved: -reservation.quantity } },
            { new: true, session },
          );
          if (!balance) throw new AppError('آزادسازی رزرو موجودی با خطا مواجه شد؛ سفارش تغییر نکرد', 409);

          await InventoryMovement.create([{
            warehouse: reservation.warehouse,
            product: reservation.product,
            variant: reservation.variant,
            type: 'reservation_release',
            quantity: reservation.quantity,
            balanceBefore: balance.quantity,
            balanceAfter: balance.quantity,
            referenceType: 'order',
            referenceId: order._id,
            note: 'آزادسازی رزرو سفارش ' + order.orderNumber,
          }], { session });

          reservation.status = 'released';
          reservation.releasedAt = new Date();
          await reservation.save({ session });
        }

        // Legacy orders without reservation records had stock deducted at payment confirmation.
        if (reservations.length === 0 && order.payment.status === 'paid' && order.status !== 'pending_payment') {
          for (const item of order.items) {
            const variantId = item.variant?.id;
            if (variantId && mongoose.isObjectIdOrHexString(variantId)) {
              await Product.updateOne(
                { _id: item.product, hasVariants: true },
                { $inc: { 'variants.$[variant].stock': item.quantity } },
                { session, arrayFilters: [{ 'variant._id': new mongoose.Types.ObjectId(variantId) }] },
              );
            } else if (!variantId) {
              await Product.updateOne(
                { _id: item.product, hasVariants: false },
                { $inc: { stock: item.quantity } },
                { session },
              );
            }
          }
        }
      }

      if (status === 'cancelled') {
        await Shipment.updateMany(
          { order: order._id, status: 'pending' },
          { $set: { status: 'cancelled' } },
          { session },
        );
        await PaymentAttempt.updateMany(
          { order: order._id, status: { $in: ['pending', 'processing'] } },
          {
            $set: {
              status: 'rejected',
              verifiedAt: new Date(),
              ...(handledBy && mongoose.isObjectIdOrHexString(handledBy)
                ? { verifiedBy: new mongoose.Types.ObjectId(handledBy) }
                : {}),
            },
          },
          { session },
        );
        order.payment.status = 'cancelled';
      }

      order.status = status;
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }

  return getAdminOrderById(orderId);
}
