import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import FinancialAccount from '@/modules/finance/models/financial-account.model';
import FinancialTransaction from '@/modules/finance/models/financial-transaction.model';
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
    status: 'confirmed',
    category: input.category,
    referenceType: 'manual',
    note: input.note,
    occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
    confirmedAt: new Date(),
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

  return {
    items: items.map((item) => ({
      ...item,
      amount: item.amount.toString(),
    })),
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
