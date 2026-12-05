import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه معتبر نیست');

export const financialAccountSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(['bank', 'cash', 'crypto_wallet']),
  currency: z.enum(['TOMAN', 'USDT']),
  bankName: z.string().trim().max(100).optional(),
  accountHolder: z.string().trim().max(120).optional(),
  cardNumber: z.string().trim().max(30).optional(),
  iban: z.string().trim().max(34).optional(),
  walletAddress: z.string().trim().max(180).optional(),
  network: z.string().trim().max(40).optional(),
  openingBalance: z.string().regex(/^(0|[1-9]\d*)(\.\d{1,6})?$/, 'موجودی اولیه معتبر نیست').default('0'),
  isActive: z.boolean().optional(),
}).strict().superRefine((value, context) => {
  if (value.currency === 'TOMAN' && value.openingBalance.includes('.')) {
    context.addIssue({ code: 'custom', path: ['openingBalance'], message: 'موجودی تومان باید عدد صحیح باشد' });
  }
  if (value.type === 'crypto_wallet' && value.currency !== 'USDT') {
    context.addIssue({ code: 'custom', path: ['currency'], message: 'واحد پول کیف پول رمزارز باید USDT باشد' });
  }
  if (value.type === 'crypto_wallet' && (!value.walletAddress || !value.network)) {
    context.addIssue({ code: 'custom', path: ['walletAddress'], message: 'آدرس کیف پول و شبکه الزامی است' });
  }
  if (value.type === 'bank' && !value.cardNumber && !value.iban && !value.accountHolder) {
    context.addIssue({ code: 'custom', path: ['cardNumber'], message: 'اطلاعات حساب بانکی را وارد کنید' });
  }
});

export const financialTransactionSchema = z.object({
  accountId: objectId,
  type: z.enum(['income', 'expense', 'refund']),
  amount: z.string().regex(/^(0|[1-9]\d*)(\.\d{1,6})?$/, 'مبلغ معتبر نیست'),
  currency: z.enum(['TOMAN', 'USDT']),
  category: z.string().trim().min(2).max(80),
  counterpartyName: z.string().trim().max(120).optional(),
  status: z.enum(['pending', 'confirmed']).default('confirmed'),
  note: z.string().trim().min(3).max(500),
  occurredAt: z.string().datetime().optional(),
  dueAt: z.string().datetime().optional(),
}).strict().superRefine((value, context) => {
  if (value.status === 'pending' && value.type !== 'expense') {
    context.addIssue({ code: 'custom', path: ['status'], message: 'فقط هزینه‌ها می‌توانند در وضعیت پرداخت‌نشده ثبت شوند' });
  }
  if (value.amount === '0' || /^0\.0+$/.test(value.amount)) {
    context.addIssue({ code: 'custom', path: ['amount'], message: 'مبلغ باید بیشتر از صفر باشد' });
  }
  if (value.currency === 'TOMAN' && value.amount.includes('.')) {
    context.addIssue({ code: 'custom', path: ['amount'], message: 'مبلغ تومان باید عدد صحیح باشد' });
  }
});

export const financeQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  accountId: objectId.optional(),
  type: z.enum(['all', 'income', 'expense', 'refund', 'adjustment']).default('all'),
  status: z.enum(['all', 'pending', 'confirmed', 'cancelled']).default('confirmed'),
  currency: z.enum(['all', 'TOMAN', 'USDT']).default('all'),
}).strict();

export type FinancialAccountInput = z.infer<typeof financialAccountSchema>;
export type FinancialTransactionInput = z.infer<typeof financialTransactionSchema>;
