import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import FinancialAccount from '@/modules/finance/models/financial-account.model';
import FinancialTransaction from '@/modules/finance/models/financial-transaction.model';
import Order from '@/modules/orders/models/order.model';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import type { FinancialAccountInput, FinancialTransactionInput } from '@/lib/validations/finance.schema';

export async function listFinancialAccounts() {
  return FinancialAccount.find().sort({ isActive: -1, currency: 1, name: 1 }).lean();
}

export async function createFinancialAccount(input: FinancialAccountInput) {
  return FinancialAccount.create({
    ...input,
    openingBalance: mongoose.Types.Decimal128.fromString(input.openingBalance),
  });
}

export async function createFinancialTransaction(input: FinancialTransactionInput, createdBy?: string) {
  const account = await FinancialAccount.findOne({ _id: input.accountId, isActive: true }).lean();
  if (!account) throw new AppError('حساب مالی فعال پیدا نشد', 404);
  if (account.currency !== input.currency) {
    throw new AppError('واحد پول تراکنش با واحد پول حساب یکسان نیست', 400);
  }

  const amount = mongoose.Types.Decimal128.fromString(input.amount);
  const transaction = await FinancialTransaction.create({
    account: account._id,
    type: input.type,
    amount,
    currency: input.currency,
    status: input.status,
    category: input.category,
    counterpartyName: input.counterpartyName ?? '',
    referenceType: 'manual',
    note: input.note,
    occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
    dueAt: input.dueAt ? new Date(input.dueAt) : null,
    confirmedAt: input.status === 'confirmed' ? new Date() : null,
    createdBy: createdBy && mongoose.isObjectIdOrHexString(createdBy) ? createdBy : null,
  });

  return transaction;
}

export async function listFinancialTransactions(options: {
  page: number;
  limit: number;
  accountId?: string;
  type: 'all' | 'income' | 'expense' | 'refund' | 'adjustment';
  status: 'all' | 'pending' | 'confirmed' | 'cancelled';
  currency: 'all' | 'TOMAN' | 'USDT';
}) {
  const filter: Record<string, unknown> = {};
  if (options.accountId) filter.account = options.accountId;
  if (options.type !== 'all') filter.type = options.type;
  if (options.status !== 'all') filter.status = options.status;
  if (options.currency !== 'all') filter.currency = options.currency;

  const [items, total] = await Promise.all([
    FinancialTransaction.find(filter)
      .sort({ occurredAt: -1, createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('account', 'name type currency')
      .lean(),
    FinancialTransaction.countDocuments(filter),
  ]);

  const paymentIds = items.filter((item) => item.referenceType === 'payment' && item.referenceId).map((item) => item.referenceId);
  const orderIds = items.filter((item) => item.referenceType === 'order' && item.referenceId).map((item) => item.referenceId);
  const paymentAttempts = paymentIds.length
    ? await PaymentAttempt.find({ _id: { $in: paymentIds } })
        .populate({ path: 'order', select: 'orderNumber user', populate: { path: 'user', select: 'firstName lastName mobile' } })
        .lean()
    : [];
  const paymentById = new Map(paymentAttempts.map((attempt) => [attempt._id.toString(), attempt]));
  const orderPaymentAttempts = orderIds.length
    ? await PaymentAttempt.find({ order: { $in: orderIds } }).sort({ createdAt: -1 }).lean()
    : [];
  const latestAttemptByOrder = new Map<string, (typeof orderPaymentAttempts)[number]>();
  for (const attempt of orderPaymentAttempts) {
    const key = attempt.order.toString();
    if (!latestAttemptByOrder.has(key)) latestAttemptByOrder.set(key, attempt);
  }
  const relatedOrders = orderIds.length
    ? await Order.find({ _id: { $in: orderIds } }).populate('user', 'firstName lastName mobile').lean()
    : [];
  const orderById = new Map(relatedOrders.map((order) => [order._id.toString(), order as unknown as {
    _id?: mongoose.Types.ObjectId;
    orderNumber?: string;
    payment?: { provider?: string };
    user?: { firstName?: string; lastName?: string; mobile?: string } | null;
  }]));

  return {
    items: items.map((item) => {
      const attempt = item.referenceId
        ? item.referenceType === 'payment'
          ? paymentById.get(item.referenceId.toString())
          : item.referenceType === 'order'
            ? latestAttemptByOrder.get(item.referenceId.toString())
            : undefined
        : undefined;
      const relatedOrder = item.referenceType === 'payment'
        ? attempt?.order as unknown as {
            _id?: mongoose.Types.ObjectId;
            orderNumber?: string;
            payment?: { provider?: string };
            user?: { firstName?: string; lastName?: string; mobile?: string } | null;
          } | undefined
        : item.referenceId ? orderById.get(item.referenceId.toString()) : undefined;
      return {
        ...item,
        amount: item.amount.toString(),
        orderId: relatedOrder?._id?.toString() ?? (item.referenceType === 'order' ? item.referenceId?.toString() : ''),
        orderNumber: relatedOrder?.orderNumber ?? '',
        customerName: relatedOrder?.user
          ? [relatedOrder.user.firstName, relatedOrder.user.lastName].filter(Boolean).join(' ')
          : '',
        customerMobile: relatedOrder?.user?.mobile ?? '',
        paymentMethodName: attempt?.methodSnapshot?.name ?? (relatedOrder?.payment?.provider || (item.referenceType === 'order' ? 'پرداخت آنلاین' : '')),
        paymentMethodType: attempt?.methodSnapshot?.type ?? '',
      };
    }),
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.ceil(total / options.limit),
    },
  };
}

export async function getFinanceSummary() {
  const zero = mongoose.Types.Decimal128.fromString('0');
  const accounts = await FinancialAccount.aggregate([
    { $match: { isActive: true } },
    {
      $lookup: {
        from: FinancialTransaction.collection.name,
        let: { accountId: '$_id', accountCurrency: '$currency' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$account', '$$accountId'] },
                  { $eq: ['$currency', '$$accountCurrency'] },
                  { $eq: ['$status', 'confirmed'] },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              balanceDelta: {
                $sum: {
                  $switch: {
                    branches: [
                      { case: { $in: ['$type', ['income', 'transfer_in']] }, then: '$amount' },
                      { case: { $in: ['$type', ['expense', 'refund', 'transfer_out']] }, then: { $multiply: ['$amount', -1] } },
                    ],
                    default: zero,
                  },
                },
              },
            },
          },
        ],
        as: 'transactionTotals',
      },
    },
    {
      $project: {
        name: 1,
        type: 1,
        currency: 1,
        balance: {
          $add: [
            { $ifNull: ['$openingBalance', zero] },
            { $ifNull: [{ $arrayElemAt: ['$transactionTotals.balanceDelta', 0] }, zero] },
          ],
        },
      },
    },
  ]);

  return accounts.map((account) => ({
    ...account,
    balance: account.balance.toString(),
  }));
}


export async function getFinanceObligations() {
  const [orders, payables] = await Promise.all([
    Order.find({
      status: { $nin: ['cancelled', 'refunded'] },
      'payment.status': { $ne: 'paid' },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('user', 'firstName lastName mobile')
      .lean(),
    FinancialTransaction.find({ type: 'expense', status: 'pending' })
      .sort({ occurredAt: 1 })
      .limit(100)
      .populate('account', 'name type currency')
      .lean(),
  ]);

  const orderIds = orders.map((order) => order._id);
  const attempts = orderIds.length
    ? await PaymentAttempt.find({ order: { $in: orderIds } }).sort({ createdAt: -1 }).lean()
    : [];
  const latestAttemptByOrder = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    const key = attempt.order.toString();
    if (!latestAttemptByOrder.has(key)) latestAttemptByOrder.set(key, attempt);
  }

  return {
    receivables: orders.map((order) => {
      const attempt = latestAttemptByOrder.get(order._id.toString());
      const customer = order.user as unknown as { firstName?: string; lastName?: string; mobile?: string } | null;
      return {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        customerName: customer ? [customer.firstName, customer.lastName].filter(Boolean).join(' ') : 'کاربر حذف‌شده',
        customerMobile: customer?.mobile ?? '',
        amount: String(order.total),
        currency: order.currency,
        paymentMethod: attempt?.methodSnapshot?.name ?? 'روش پرداخت انتخاب نشده',
        createdAt: order.createdAt,
        status: order.status,
      };
    }),
    payables: payables.map((item) => ({
      _id: item._id.toString(),
      counterpartyName: item.counterpartyName || 'طرف حساب ثبت نشده',
      category: item.category,
      amount: item.amount.toString(),
      currency: item.currency,
      note: item.note,
      dueAt: item.dueAt ? item.dueAt.toISOString() : null,
      account: item.account,
    })),
  };
}

export async function settleFinancialPayable(transactionId: string, settledBy?: string) {
  if (!mongoose.isObjectIdOrHexString(transactionId)) throw new AppError('شناسه هزینه معتبر نیست', 400);
  const transaction = await FinancialTransaction.findOneAndUpdate(
    { _id: transactionId, type: 'expense', status: 'pending' },
    { $set: { status: 'confirmed', confirmedAt: new Date(), ...(settledBy && mongoose.isObjectIdOrHexString(settledBy) ? { settledBy } : {}) } },
    { new: true, runValidators: true },
  );
  if (!transaction) throw new AppError('هزینه پرداخت‌نشده پیدا نشد یا قبلاً تسویه شده است', 409);
  return transaction;
}
