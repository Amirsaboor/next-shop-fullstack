import 'server-only';

import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import InventoryBalance from '@/modules/inventory/models/inventory-balance.model';
import InventoryMovement from '@/modules/inventory/models/inventory-movement.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
import InventoryTransfer from '@/modules/inventory/models/inventory-transfer.model';
import Warehouse from '@/modules/inventory/models/warehouse.model';
import Order from '@/modules/orders/models/order.model';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import Product from '@/modules/products/models/product.model';
import type { InventoryAdjustmentInput, InventoryTransferInput } from '@/lib/validations/inventory.schema';

function createTransferNumber() {
  const date = new Date();
  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('');
  return `TRF-${day}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function itemFilter(warehouseId: string, productId: string, variantId?: string | null) {
  return {
    warehouse: new mongoose.Types.ObjectId(warehouseId),
    product: new mongoose.Types.ObjectId(productId),
    variant: variantId ? new mongoose.Types.ObjectId(variantId) : null,
  };
}

export async function getInventory(options: {
  page: number;
  limit: number;
  warehouseId?: string;
  productId?: string;
  search?: string;
  stockStatus: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
}) {
  const filter: Record<string, unknown> = {};
  if (options.warehouseId) filter.warehouse = options.warehouseId;
  if (options.productId) filter.product = options.productId;

  if (options.search?.trim()) {
    const searchTerm = options.search.trim();
    const matchingProducts = await Product.find({
      $or: [
        { $text: { $search: searchTerm } },
        { productCode: searchTerm.toUpperCase() },
      ],
    }).select('_id').lean();
    filter.product = { $in: matchingProducts.map((product) => product._id) };
  }

  if (options.stockStatus === 'in_stock') {
    filter.$expr = { $gt: [{ $subtract: ['$quantity', '$reserved'] }, 0] };
  }
  if (options.stockStatus === 'out_of_stock') {
    filter.$expr = { $lte: [{ $subtract: ['$quantity', '$reserved'] }, 0] };
  }
  if (options.stockStatus === 'low_stock') {
    filter.$expr = {
      $and: [
        { $gt: [{ $subtract: ['$quantity', '$reserved'] }, 0] },
        { $lte: [{ $subtract: ['$quantity', '$reserved'] }, 5] },
      ],
    };
  }

  const [items, total] = await Promise.all([
    InventoryBalance.find(filter)
      .sort({ updatedAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('warehouse', 'name code city province')
      .populate('product', 'name productCode slug images hasVariants variants')
      .lean(),
    InventoryBalance.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit),
    },
  };
}

export async function adjustInventory(input: InventoryAdjustmentInput, performedBy?: string) {
  const session = await mongoose.startSession();
  let updatedBalance: unknown;

  try {
    await session.withTransaction(async () => {
      const warehouse = await Warehouse.findOne({ _id: input.warehouseId, isActive: true }).session(session);
      if (!warehouse) throw new AppError('انبار فعال موردنظر پیدا نشد', 404);

      const product = (await Product.findById(input.productId).select('_id hasVariants variants').session(session)) as {
        hasVariants: boolean;
        variants: Array<{ _id: mongoose.Types.ObjectId }>;
      } | null;
      if (!product) throw new AppError('محصول موردنظر پیدا نشد', 404);

      if (product.hasVariants && !input.variantId) {
        throw new AppError('برای این محصول باید تنوع مشخصی انتخاب شود', 400);
      }
      if (!product.hasVariants && input.variantId) {
        throw new AppError('این محصول تنوع ندارد', 400);
      }
      if (input.variantId && !product.variants.some((variant) => variant._id.toString() === input.variantId)) {
        throw new AppError('تنوع انتخاب‌شده برای این محصول معتبر نیست', 400);
      }

      const filter = itemFilter(input.warehouseId, input.productId, input.variantId);
      const beforeFilter = input.change < 0
        ? {
            ...filter,
            $expr: {
              $gte: [
                { $subtract: ['$quantity', '$reserved'] },
                Math.abs(input.change),
              ],
            },
          }
        : filter;

      const balance = await InventoryBalance.findOneAndUpdate(
        beforeFilter,
        {
          $inc: { quantity: input.change },
          ...(input.change > 0 ? { $setOnInsert: { reserved: 0 } } : {}),
        },
        {
          new: true,
          upsert: input.change > 0,
          session,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );

      if (!balance) {
        throw new AppError(
          input.change < 0
            ? 'موجودی آزاد برای کاهش به این میزان کافی نیست'
            : 'اصلاح موجودی انجام نشد',
          409,
        );
      }

      const after = balance.quantity;
      const before = after - input.change;
      updatedBalance = balance;

      await InventoryMovement.create(
        [{
          ...filter,
          type: 'adjustment',
          quantity: Math.abs(input.change),
          balanceBefore: before,
          balanceAfter: after,
          referenceType: 'manual',
          note: input.note,
          performedBy: performedBy && mongoose.isObjectIdOrHexString(performedBy) ? performedBy : null,
        }],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return updatedBalance;
}

export async function transferInventory(input: InventoryTransferInput, performedBy?: string) {
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new AppError('انبار مبدأ و مقصد باید متفاوت باشند', 400);
  }

  const session = await mongoose.startSession();
  let transferId: mongoose.Types.ObjectId | null = null;

  try {
    await session.withTransaction(async () => {
      const [source, destination] = await Promise.all([
        Warehouse.findOne({ _id: input.fromWarehouseId, isActive: true }).session(session),
        Warehouse.findOne({ _id: input.toWarehouseId, isActive: true }).session(session),
      ]);
      if (!source || !destination) throw new AppError('هر دو انبار باید فعال باشند', 404);

      const normalizedItems = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
      for (const item of input.items) {
        const key = `${item.productId}:${item.variantId ?? 'base'}`;
        const current = normalizedItems.get(key);
        normalizedItems.set(key, {
          productId: item.productId,
          variantId: item.variantId ?? null,
          quantity: (current?.quantity ?? 0) + item.quantity,
        });
      }
      const items = Array.from(normalizedItems.values());

      // Validate every product/variant before writing any stock changes.
      for (const item of items) {
        const product = (await Product.findById(item.productId).select('_id hasVariants variants').session(session)) as {
          hasVariants: boolean;
          variants: Array<{ _id: mongoose.Types.ObjectId }>;
        } | null;
        if (!product) throw new AppError('یکی از محصولات انتقال پیدا نشد', 404);
        if (product.hasVariants && !item.variantId) {
          throw new AppError('برای محصول دارای تنوع باید تنوع مشخص شود', 400);
        }
        if (!product.hasVariants && item.variantId) {
          throw new AppError('تنوع انتخاب‌شده معتبر نیست', 400);
        }
        if (item.variantId && !product.variants.some((variant) => variant._id.toString() === item.variantId)) {
          throw new AppError('تنوع انتخاب‌شده معتبر نیست', 400);
        }
      }

      const [transfer] = await InventoryTransfer.create(
        [{
          transferNumber: createTransferNumber(),
          fromWarehouse: source._id,
          toWarehouse: destination._id,
          items: items.map((item) => ({
            product: new mongoose.Types.ObjectId(item.productId),
            variant: item.variantId ? new mongoose.Types.ObjectId(item.variantId) : null,
            quantity: item.quantity,
          })),
          note: input.note ?? '',
          performedBy: performedBy && mongoose.isObjectIdOrHexString(performedBy) ? performedBy : null,
        }],
        { session },
      );
      transferId = transfer._id;

      for (const item of items) {
        const sourceFilter = itemFilter(input.fromWarehouseId, item.productId, item.variantId);
        const destinationFilter = itemFilter(input.toWarehouseId, item.productId, item.variantId);

        // Reserve-free stock is deducted atomically to prevent concurrent transfers overselling it.
        const sourceBalance = await InventoryBalance.findOneAndUpdate(
          {
            ...sourceFilter,
            $expr: {
              $gte: [
                { $subtract: ['$quantity', '$reserved'] },
                item.quantity,
              ],
            },
          },
          { $inc: { quantity: -item.quantity } },
          { new: true, session },
        );

        if (!sourceBalance) {
          throw new AppError('موجودی آزاد یکی از کالاها در انبار مبدأ کافی نیست', 409);
        }

        // Increment/upsert the destination balance atomically; concurrent receipts cannot overwrite each other.
        const destinationBalance = await InventoryBalance.findOneAndUpdate(
          destinationFilter,
          {
            $inc: { quantity: item.quantity },
            $setOnInsert: { reserved: 0 },
          },
          {
            new: true,
            upsert: true,
            session,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        );

        if (!destinationBalance) {
          throw new AppError('ثبت موجودی در انبار مقصد انجام نشد', 500);
        }

        const sourceBefore = sourceBalance.quantity + item.quantity;
        const destinationBefore = destinationBalance.quantity - item.quantity;

        await InventoryMovement.create(
          [
            {
              ...sourceFilter,
              type: 'transfer_out',
              quantity: item.quantity,
              balanceBefore: sourceBefore,
              balanceAfter: sourceBalance.quantity,
              referenceType: 'transfer',
              referenceId: transfer._id,
              relatedWarehouse: destination._id,
              note: input.note ?? '',
              performedBy: performedBy && mongoose.isObjectIdOrHexString(performedBy) ? performedBy : null,
            },
            {
              ...destinationFilter,
              type: 'transfer_in',
              quantity: item.quantity,
              balanceBefore: destinationBefore,
              balanceAfter: destinationBalance.quantity,
              referenceType: 'transfer',
              referenceId: transfer._id,
              relatedWarehouse: source._id,
              note: input.note ?? '',
              performedBy: performedBy && mongoose.isObjectIdOrHexString(performedBy) ? performedBy : null,
            },
          ],
          { session },
        );
      }
    });
  } finally {
    await session.endSession();
  }

  if (!transferId) throw new AppError('انتقال موجودی ثبت نشد', 500);
  return InventoryTransfer.findById(transferId)
    .populate('fromWarehouse', 'name code')
    .populate('toWarehouse', 'name code')
    .populate('items.product', 'name productCode')
    .lean();
}

export async function getInventoryMovements(options: {
  page: number;
  limit: number;
  warehouseId?: string;
  productId?: string;
  type: 'all' | 'opening' | 'purchase' | 'sale' | 'reservation' | 'reservation_release' | 'transfer_in' | 'transfer_out' | 'adjustment' | 'return';
}) {
  const filter: Record<string, unknown> = {};
  if (options.warehouseId) filter.warehouse = options.warehouseId;
  if (options.productId) filter.product = options.productId;
  if (options.type !== 'all') filter.type = options.type;

  const [items, total] = await Promise.all([
    InventoryMovement.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('warehouse', 'name code city')
      .populate('product', 'name productCode')
      .populate('relatedWarehouse', 'name code')
      .populate('performedBy', 'firstName lastName')
      .lean(),
    InventoryMovement.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit),
    },
  };
}

export async function expireInventoryReservations(batchSize = 200) {
  const session = await mongoose.startSession();
  let expiredCount = 0;

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      // A submitted receipt or transaction ID is awaiting manual verification; keep its stock reserved.
      const processingOrderIds = await PaymentAttempt.distinct('order', { status: 'processing' }).session(session);
      const reservations = await InventoryReservation.find({
        status: 'active',
        expiresAt: { $lte: now },
        order: { $nin: processingOrderIds },
      })
        .sort({ expiresAt: 1 })
        .limit(Math.min(1000, Math.max(1, batchSize)))
        .session(session);

      const affectedOrderIds = new Set<string>();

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

        if (!balance) {
          throw new AppError('آزادسازی یکی از رزروهای منقضی‌شده ممکن نشد؛ عملیات لغو شد', 409);
        }

        await InventoryMovement.create(
          [{
            warehouse: reservation.warehouse,
            product: reservation.product,
            variant: reservation.variant,
            type: 'reservation_release',
            quantity: reservation.quantity,
            balanceBefore: balance.quantity,
            balanceAfter: balance.quantity,
            referenceType: 'order',
            referenceId: reservation.order,
            note: 'آزادسازی خودکار رزرو منقضی‌شده',
          }],
          { session },
        );

        reservation.status = 'expired';
        reservation.releasedAt = now;
        reservation.expiredAt = now;
        await reservation.save({ session });
        affectedOrderIds.add(reservation.order.toString());
        expiredCount += 1;
      }

      if (affectedOrderIds.size > 0) {
        const affectedIds = Array.from(affectedOrderIds);
        // Release every remaining active allocation for an order once one of its reservations expires.
        const remainingReservations = await InventoryReservation.find({
          order: { $in: affectedIds },
          status: 'active',
        }).session(session);
        for (const reservation of remainingReservations) {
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
          if (!balance) throw new AppError('آزادسازی رزروهای باقی‌مانده سفارش منقضی‌شده ممکن نشد', 409);
          await InventoryMovement.create([{
            warehouse: reservation.warehouse,
            product: reservation.product,
            variant: reservation.variant,
            type: 'reservation_release',
            quantity: reservation.quantity,
            balanceBefore: balance.quantity,
            balanceAfter: balance.quantity,
            referenceType: 'order',
            referenceId: reservation.order,
            note: 'آزادسازی سایر رزروهای سفارش منقضی‌شده',
          }], { session });
          reservation.status = 'expired';
          reservation.releasedAt = now;
          reservation.expiredAt = now;
          await reservation.save({ session });
          expiredCount += 1;
        }

        const affectedOrders = await Order.find({
          _id: { $in: affectedIds },
          status: { $ne: 'cancelled' },
          'payment.status': 'pending',
        }).session(session);
        for (const order of affectedOrders) {
          order.status = 'cancelled';
          order.payment.status = 'cancelled';
          order.statusHistory.push({
            from: order.status === 'cancelled' ? 'pending_payment' : order.status,
            to: 'cancelled',
            note: 'سفارش به دلیل پایان مهلت رزرو موجودی به‌صورت خودکار لغو شد',
            changedBy: null,
            changedAt: now,
            source: 'system',
          });
          await order.save({ session });
        }
        await PaymentAttempt.updateMany(
          {
            order: { $in: affectedIds },
            status: { $in: ['pending', 'processing'] },
          },
          {
            $set: { status: 'rejected', verifiedAt: now },
          },
          { session },
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return { expiredCount };
}
