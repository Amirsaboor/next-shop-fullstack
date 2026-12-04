import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import Order from '@/modules/orders/models/order.model';
import Product from '@/modules/products/models/product.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
import PaymentMethod from '@/modules/payments/models/payment-method.model';
import Shipment from '@/modules/orders/models/shipment.model';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import FinancialAccount from '@/modules/finance/models/financial-account.model';
import FinancialTransaction from '@/modules/finance/models/financial-transaction.model';
import { getPaymentProvider } from '@/modules/payments/providers/payment-provider';

type ConfirmOrderPaymentInput = {
  orderId: string;
  provider: string;
  transactionId: string;
};

export async function initializeOrderPayment(userId: string, orderId: string) {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    throw new AppError('شناسه سفارش معتبر نیست', 400);
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  }).lean();

  if (!order) {
    throw new AppError('سفارش موردنظر پیدا نشد', 404);
  }

  if (order.status !== 'pending_payment' || order.payment.status !== 'pending') {
    throw new AppError('این سفارش در وضعیت قابل پرداخت نیست', 409);
  }

  const provider = getPaymentProvider();
  const payment = await provider.createPayment({
    orderId: order._id.toString(),
    orderNumber: order.orderNumber,
    amount: order.total,
    currency: order.currency,
    callbackUrl: process.env.PAYMENT_CALLBACK_URL ?? '',
  });

  const updateResult = await Order.updateOne(
    {
      _id: order._id,
      user: userId,
      status: 'pending_payment',
      'payment.status': 'pending',
    },
    {
      $set: {
        'payment.provider': provider.name,
        'payment.transactionId': payment.transactionId,
      },
    },
  );

  if (updateResult.modifiedCount !== 1) {
    throw new AppError('وضعیت سفارش تغییر کرده است؛ دوباره تلاش کنید', 409);
  }

  return {
    orderId: order._id.toString(),
    transactionId: payment.transactionId,
    paymentUrl: payment.paymentUrl,
  };
}

/**
 * Call this function only after the payment gateway's server-to-server
 * verification succeeds. Never expose it through an unauthenticated client API.
 */
export async function confirmOrderPayment(input: ConfirmOrderPaymentInput) {
  if (!mongoose.isObjectIdOrHexString(input.orderId)) {
    throw new AppError('شناسه سفارش معتبر نیست', 400);
  }

  if (!input.provider.trim() || !input.transactionId.trim()) {
    throw new AppError('اطلاعات تراکنش پرداخت معتبر نیست', 400);
  }

  const session = await mongoose.startSession();
  let confirmedOrder: unknown = null;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(input.orderId).session(session);

      if (!order) {
        throw new AppError('سفارش موردنظر پیدا نشد', 404);
      }

      // Idempotency: repeated verified callbacks never deduct stock twice.
      if (order.payment.status === 'paid') {
        confirmedOrder = order.toObject();
        return;
      }

      if (order.payment.status !== 'pending') {
        throw new AppError('وضعیت پرداخت این سفارش قابل تأیید نیست', 409);
      }

      const reservations = await InventoryReservation.find({ order: order._id }).session(session);

      if (reservations.length > 0) {
        const now = new Date();
        const activeReservations = reservations.filter(
          (reservation) => reservation.status === 'active' && reservation.expiresAt > now,
        );

        if (activeReservations.length !== reservations.length) {
          throw new AppError('مهلت رزرو موجودی این سفارش به پایان رسیده است؛ پرداخت نیازمند بررسی مدیر است', 409);
        }

        // Payment confirms the reservation; physical stock leaves the warehouse on dispatch.
        for (const reservation of activeReservations) {
          reservation.status = 'confirmed';
          reservation.confirmedAt = new Date();
          await reservation.save({ session });
        }
      } else {
        // Backward compatibility for orders created before inventory reservations existed.
        for (const item of order.items) {
          const quantity = item.quantity;
          const variantId = item.variant?.id;
          let updateResult;

          if (variantId) {
            if (!mongoose.isObjectIdOrHexString(variantId)) {
              throw new AppError('تنوع یکی از محصولات سفارش معتبر نیست', 409);
            }

            const variantObjectId = new mongoose.Types.ObjectId(variantId);
            updateResult = await Product.updateOne(
              {
                _id: item.product,
                isActive: true,
                hasVariants: true,
                variants: {
                  $elemMatch: {
                    _id: variantObjectId,
                    isActive: true,
                    stock: { $gte: quantity },
                  },
                },
              },
              { $inc: { 'variants.$[variant].stock': -quantity } },
              {
                session,
                arrayFilters: [{
                  'variant._id': variantObjectId,
                  'variant.isActive': true,
                  'variant.stock': { $gte: quantity },
                }],
              },
            );
          } else {
            updateResult = await Product.updateOne(
              {
                _id: item.product,
                isActive: true,
                hasVariants: false,
                stock: { $gte: quantity },
              },
              { $inc: { stock: -quantity } },
              { session },
            );
          }

          if (updateResult.modifiedCount !== 1) {
            throw new AppError(
              `موجودی محصول «${item.name}» کافی نیست؛ پرداخت سفارش قابل تأیید نیست`,
              409,
            );
          }
        }
      }

      const now = new Date();
      const activeReservations = await InventoryReservation.find({ order: order._id, status: 'active' }).session(session);
      if (activeReservations.some((reservation) => reservation.expiresAt <= now)) {
        throw new AppError('مهلت رزرو موجودی پایان یافته است؛ پرداخت باید به‌صورت دستی بررسی شود', 409);
      }
      for (const reservation of activeReservations) {
        reservation.status = 'confirmed';
        reservation.confirmedAt = now;
        await reservation.save({ session });
      }

      const previousStatus = order.status;
      order.payment.status = 'paid';
      order.payment.provider = input.provider;
      order.payment.transactionId = input.transactionId;
      order.payment.paidAt = now;
      if (previousStatus === 'pending_payment') {
        order.status = 'processing';
        order.statusHistory.push({
          from: previousStatus,
          to: 'processing',
          note: 'پرداخت آنلاین توسط درگاه تأیید شد',
          changedBy: null,
          changedAt: now,
          source: 'system',
        });
      }
      await order.save({ session });

      const onlineAttempt = await PaymentAttempt.findOne({
        order: order._id,
        'methodSnapshot.type': 'online',
        status: 'processing',
      }).sort({ createdAt: -1 }).session(session);
      if (onlineAttempt) {
        onlineAttempt.status = 'paid';
        onlineAttempt.gatewayTransactionId = input.transactionId;
        onlineAttempt.paidAt = new Date();
        onlineAttempt.verifiedAt = new Date();
        await onlineAttempt.save({ session });
      }

      await FinancialTransaction.create([{
        account: null,
        type: 'income',
        amount: mongoose.Types.Decimal128.fromString(String(order.total)),
        currency: order.currency,
        status: 'confirmed',
        category: 'دریافت سفارش آنلاین',
        referenceType: onlineAttempt ? 'payment' : 'order',
        referenceId: onlineAttempt?._id ?? order._id,
        idempotencyKey: onlineAttempt
          ? 'payment-attempt:' + onlineAttempt._id.toString()
          : 'online-order-payment:' + order._id.toString(),
        note: 'دریافت آنلاین سفارش ' + order.orderNumber,
        occurredAt: now,
        confirmedAt: now,
      }], { session });

      confirmedOrder = order.toObject();
    });
  } finally {
    await session.endSession();
  }

  if (!confirmedOrder) {
    throw new AppError('تأیید پرداخت سفارش انجام نشد', 500);
  }

  return confirmedOrder;
}

export async function initializeOrderPaymentWithMethod(userId: string, orderId: string, methodId: string) {
  if (!mongoose.isObjectIdOrHexString(orderId) || !mongoose.isObjectIdOrHexString(methodId)) {
    throw new AppError('شناسه سفارش یا روش پرداخت معتبر نیست', 400);
  }
  const [order, method] = await Promise.all([
    Order.findOne({ _id: orderId, user: userId }).lean(),
    PaymentMethod.findOne({ _id: methodId, isActive: true }).lean(),
  ]);
  if (!order) throw new AppError('سفارش موردنظر پیدا نشد', 404);
  if (!method) throw new AppError('روش پرداخت انتخاب‌شده فعال نیست', 404);

  const existingAttempt = await PaymentAttempt.findOne({
    order: order._id, method: method._id, status: { $in: ['pending', 'processing'] },
  }).sort({ createdAt: -1 }).lean();
  if (existingAttempt) {
    return {
      orderId: order._id.toString(),
      paymentAttemptId: existingAttempt._id.toString(),
      methodType: method.type,
      status: existingAttempt.status,
      paymentUrl: '',
      instructions: method.description,
      bankTransfer: method.type === 'bank_transfer' ? method.bankTransfer : undefined,
      crypto: method.type === 'crypto' ? method.crypto : undefined,
      cod: method.type === 'cod' ? method.cod : undefined,
    };
  }

  if (order.status !== 'pending_payment' || order.payment.status !== 'pending') {
    throw new AppError('این سفارش در وضعیت قابل پرداخت نیست', 409);
  }
  if (method.type === 'cod' && method.cod?.maxOrderAmount != null && order.total > method.cod.maxOrderAmount) {
    throw new AppError('مبلغ سفارش از سقف مجاز پرداخت در محل بیشتر است', 400);
  }

  let gatewayPayment: { transactionId: string; paymentUrl: string } | null = null;
  if (method.type === 'online') {
    gatewayPayment = await getPaymentProvider().createPayment({
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      amount: order.total,
      currency: order.currency,
      callbackUrl: process.env.PAYMENT_CALLBACK_URL ?? '',
    });
  }

  const session = await mongoose.startSession();
  let result: Record<string, unknown> | null = null;
  try {
    await session.withTransaction(async () => {
      const currentOrder = await Order.findOne({
        _id: order._id, user: userId, status: 'pending_payment', 'payment.status': 'pending',
      }).session(session);
      if (!currentOrder) throw new AppError('وضعیت سفارش تغییر کرده است؛ دوباره تلاش کنید', 409);

      const reservations = await InventoryReservation.find({
        order: currentOrder._id, status: 'active',
      }).session(session);
      const now = new Date();
      if (reservations.some((reservation) => reservation.expiresAt <= now)) {
        throw new AppError('مهلت رزرو موجودی سفارش به پایان رسیده است؛ سفارش را دوباره ثبت کنید', 409);
      }
      if (method.type === 'cod') {
        for (const reservation of reservations) {
          reservation.status = 'confirmed';
          reservation.confirmedAt = new Date();
          await reservation.save({ session });
        }
      }

      const config = method.type === 'bank_transfer' ? method.bankTransfer :
        method.type === 'crypto' ? method.crypto :
        method.type === 'online' ? method.online : method.type === 'cod' ? method.cod : undefined;
      const gatewayTransactionId = gatewayPayment?.transactionId ?? '';
      const [attempt] = await PaymentAttempt.create([{
        order: currentOrder._id,
        method: method._id,
        methodSnapshot: { name: method.name, code: method.code, type: method.type, config: config ?? {} },
        amount: mongoose.Types.Decimal128.fromString(String(order.total)),
        currency: order.currency,
        status: method.type === 'online' || method.type === 'other' ? 'processing' : 'pending',
        gatewayTransactionId,
      }], { session });

      currentOrder.payment.provider = method.code;
      currentOrder.payment.transactionId = gatewayTransactionId || attempt._id.toString();
      if (method.type === 'cod' && currentOrder.status === 'pending_payment') {
        currentOrder.status = 'processing';
        currentOrder.statusHistory.push({
          from: 'pending_payment',
          to: 'processing',
          note: 'سفارش با روش پرداخت در محل ثبت شد',
          changedBy: null,
          changedAt: new Date(),
          source: 'system',
        });
      }
      await currentOrder.save({ session });

      result = {
        orderId: currentOrder._id.toString(),
        paymentAttemptId: attempt._id.toString(),
        methodType: method.type,
        status: attempt.status,
        paymentUrl: gatewayPayment?.paymentUrl ?? '',
        instructions: method.description,
        bankTransfer: method.type === 'bank_transfer' ? method.bankTransfer : undefined,
        crypto: method.type === 'crypto' ? method.crypto : undefined,
        cod: method.type === 'cod' ? method.cod : undefined,
      };
    });
  } finally {
    await session.endSession();
  }
  if (!result) throw new AppError('ایجاد درخواست پرداخت انجام نشد', 500);
  return result;
}

export async function submitCryptoPayment(userId: string, attemptId: string, input: { txid: string; network: string }) {
  if (!mongoose.isObjectIdOrHexString(attemptId)) {
    throw new AppError('شناسه پرداخت معتبر نیست', 400);
  }

  const txid = input.txid.trim().toLowerCase();
  const network = input.network.trim().toUpperCase();
  if (!txid || !network) throw new AppError('شناسه تراکنش و شبکه الزامی هستند', 400);

  const attempt = await PaymentAttempt.findById(attemptId);
  if (!attempt) throw new AppError('درخواست پرداخت پیدا نشد', 404);
  if (attempt.methodSnapshot.type !== 'crypto') {
    throw new AppError('این درخواست پرداخت مربوط به انتقال رمزارز نیست', 400);
  }

  const order = await Order.findOne({
    _id: attempt.order,
    user: userId,
    status: 'pending_payment',
    'payment.status': 'pending',
  }).select('_id');
  if (!order) throw new AppError('سفارش متعلق به این حساب نیست یا در وضعیت قابل پرداخت قرار ندارد', 409);
  if (attempt.status !== 'pending') throw new AppError('این درخواست پرداخت دیگر قابل ویرایش نیست', 409);
  const hasExpiredReservation = await InventoryReservation.exists({
    order: order._id,
    status: 'active',
    expiresAt: { $lte: new Date() },
  });
  if (hasExpiredReservation) {
    throw new AppError('مهلت رزرو موجودی تمام شده است؛ امکان ثبت شناسه تراکنش برای این سفارش وجود ندارد', 409);
  }

  const config = attempt.methodSnapshot.config as { network?: string };
  if (!config.network || config.network.toUpperCase() !== network) {
    throw new AppError('شبکه تراکنش با شبکه کیف پول فروشگاه یکسان نیست', 400);
  }

  try {
    const updatedAttempt = await PaymentAttempt.findOneAndUpdate(
      {
        _id: attempt._id,
        status: 'pending',
        'methodSnapshot.type': 'crypto',
      },
      {
        $set: {
          txid,
          network,
          status: 'processing',
          submittedAt: new Date(),
        },
      },
      { new: true, runValidators: true },
    );

    if (!updatedAttempt) {
      throw new AppError('این درخواست پرداخت هم‌زمان تغییر کرده است؛ صفحه را تازه‌سازی کنید', 409);
    }

    return updatedAttempt;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw new AppError('این شناسه تراکنش قبلاً برای پرداخت دیگری ثبت شده است', 409);
    }
    throw error;
  }
}

export async function reviewPaymentAttempt(input: {
  attemptId: string; status: 'paid' | 'rejected'; accountId?: string; verifiedBy: string;
}) {
  if (!mongoose.isObjectIdOrHexString(input.attemptId) || !mongoose.isObjectIdOrHexString(input.verifiedBy)) {
    throw new AppError('شناسه درخواست پرداخت یا مدیر معتبر نیست', 400);
  }
  const session = await mongoose.startSession();
  let result: unknown = null;
  try {
    await session.withTransaction(async () => {
      const attempt = await PaymentAttempt.findById(input.attemptId).session(session);
      if (!attempt) throw new AppError('درخواست پرداخت پیدا نشد', 404);
      if (attempt.status === 'paid') { result = attempt.toObject(); return; }
      if (!['pending', 'processing'].includes(attempt.status)) throw new AppError('این درخواست پرداخت قبلاً تعیین تکلیف شده است', 409);

      const order = await Order.findById(attempt.order).session(session);
      if (!order) throw new AppError('سفارش مرتبط با پرداخت پیدا نشد', 404);
      if (order.status === 'cancelled' || order.payment.status === 'paid') {
        throw new AppError('سفارش لغو شده یا قبلاً پرداخت شده است؛ این پرداخت قابل تأیید نیست', 409);
      }

      const codShipments = attempt.methodSnapshot.type === 'cod'
        ? await Shipment.find({ order: order._id }).select('status').session(session)
        : [];
      const codDeliveryComplete = codShipments.length > 0
        ? codShipments.every((shipment) => shipment.status === 'delivered')
        : order.status === 'delivered';
      if (attempt.methodSnapshot.type === 'cod') {
        if (!codDeliveryComplete) throw new AppError('بررسی پرداخت در محل پس از تحویل تمام محموله‌ها انجام می‌شود', 409);
      } else if (attempt.methodSnapshot.type !== 'other' && attempt.status !== 'processing') {
        throw new AppError('تا زمانی که مشتری رسید یا شناسه تراکنش را ثبت نکرده باشد، این درخواست قابل بررسی نیست', 409);
      }

      if (attempt.methodSnapshot.type === 'bank_transfer' && !attempt.proofUrl) {
        throw new AppError('رسید بانکی برای این درخواست ثبت نشده است', 409);
      }
      if (attempt.methodSnapshot.type === 'crypto' && !attempt.txid) {
        throw new AppError('شناسه تراکنش رمزارز برای این درخواست ثبت نشده است', 409);
      }

      const now = new Date();
      if (attempt.methodSnapshot.type === 'cod' && !codDeliveryComplete) {
        throw new AppError('بررسی وصول وجه پرداخت در محل پس از تحویل تمام محموله‌ها انجام می‌شود', 409);
      }
      if (input.status === 'rejected') {
        attempt.status = 'rejected';
        attempt.verifiedAt = now;
        attempt.verifiedBy = new mongoose.Types.ObjectId(input.verifiedBy);
        await attempt.save({ session });
        result = attempt.toObject();
        return;
      }

      if (attempt.methodSnapshot.type === 'online') throw new AppError('پرداخت درگاه فقط پس از تأیید سرور به سرور درگاه قابل ثبت است', 409);
      if (attempt.methodSnapshot.type === 'cod' && !codDeliveryComplete) {
        throw new AppError('وصول وجه پرداخت در محل پس از تحویل تمام محموله‌ها ثبت می‌شود', 409);
      }
      if (!['cod', 'other'].includes(attempt.methodSnapshot.type) && attempt.status !== 'processing') {
        throw new AppError('ابتدا رسید یا شناسه تراکنش مشتری باید ثبت شود', 409);
      }
      if (!input.accountId || !mongoose.isObjectIdOrHexString(input.accountId)) {
        throw new AppError('حساب مقصد دریافت وجه را انتخاب کنید', 400);
      }
      const account = await FinancialAccount.findOne({
        _id: input.accountId, isActive: true, currency: attempt.currency,
      }).session(session);
      if (!account) throw new AppError('حساب مالی فعال با واحد پول این پرداخت پیدا نشد', 404);

      const previousOrderStatus = order.status;
      const reservations = await InventoryReservation.find({ order: order._id, status: 'active' }).session(session);
      if (reservations.some((reservation) => reservation.expiresAt <= now)) {
        throw new AppError('رزرو موجودی این سفارش منقضی شده است؛ پیش از تأیید وجه باید سفارش بررسی شود', 409);
      }
      for (const reservation of reservations) {
        reservation.status = 'confirmed';
        reservation.confirmedAt = now;
        await reservation.save({ session });
      }
      if (previousOrderStatus === 'pending_payment') {
        order.status = 'processing';
        order.statusHistory.push({
          from: previousOrderStatus,
          to: 'processing',
          note: 'پرداخت ' + attempt.methodSnapshot.name + ' توسط مدیر تأیید شد',
          changedBy: new mongoose.Types.ObjectId(input.verifiedBy),
          changedAt: now,
          source: 'admin',
        });
      }

      attempt.status = 'paid';
      attempt.verifiedAt = now;
      attempt.verifiedBy = new mongoose.Types.ObjectId(input.verifiedBy);
      attempt.paidAt = now;
      await attempt.save({ session });

      order.payment.status = 'paid';
      order.payment.provider = attempt.methodSnapshot.code;
      order.payment.transactionId = attempt.gatewayTransactionId || attempt.trackingCode || attempt.txid || attempt._id.toString();
      order.payment.paidAt = now;
      await order.save({ session });

      await PaymentAttempt.updateMany(
        { order: order._id, _id: { $ne: attempt._id }, status: { $in: ['pending', 'processing'] } },
        { $set: { status: 'rejected', verifiedAt: now, verifiedBy: new mongoose.Types.ObjectId(input.verifiedBy) } },
        { session },
      );

      await FinancialTransaction.create([{
        account: account._id,
        type: 'income',
        amount: attempt.amount,
        currency: attempt.currency,
        status: 'confirmed',
        category: 'دریافت سفارش',
        referenceType: 'payment',
        referenceId: attempt._id,
        idempotencyKey: 'payment-attempt:' + attempt._id.toString(),
        note: 'دریافت وجه سفارش ' + order.orderNumber,
        occurredAt: now,
        confirmedAt: now,
        createdBy: new mongoose.Types.ObjectId(input.verifiedBy),
      }], { session });

      result = attempt.toObject();
    });
  } finally {
    await session.endSession();
  }
  if (!result) throw new AppError('تعیین تکلیف پرداخت انجام نشد', 500);
  return result;
}
