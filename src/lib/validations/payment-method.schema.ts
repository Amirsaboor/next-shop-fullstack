import { z } from 'zod';

const common = {
  name: z.string().trim().min(2, 'نام روش پرداخت الزامی است').max(100),
  code: z.string().trim().min(2).max(50).regex(/^[a-z0-9_-]+$/, 'کد فقط باید شامل حروف انگلیسی کوچک، عدد، خط تیره و زیرخط باشد'),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
};

export const paymentMethodSchema = z.object({
  ...common,
  type: z.enum(['bank_transfer', 'cod', 'online', 'crypto', 'other']),
  bankTransfer: z.object({
    bankName: z.string().trim().max(100).optional(),
    accountHolder: z.string().trim().max(120).optional(),
    cardNumber: z.string().trim().max(30).optional(),
    iban: z.string().trim().max(34).optional(),
    accountNumber: z.string().trim().max(40).optional(),
  }).optional(),
  crypto: z.object({
    asset: z.literal('USDT').default('USDT'),
    network: z.string().trim().min(2).max(40),
    walletAddress: z.string().trim().min(10).max(180),
  }).optional(),
  online: z.object({
    providerCode: z.string().trim().min(2).max(60),
  }).optional(),
  cod: z.object({
    maxOrderAmount: z.number().int().positive().nullable().optional(),
    instructions: z.string().trim().max(500).optional(),
  }).optional(),
}).strict().superRefine((value, context) => {
  if (value.type === 'bank_transfer' && !value.bankTransfer?.cardNumber && !value.bankTransfer?.iban && !value.bankTransfer?.accountNumber) {
    context.addIssue({ code: 'custom', path: ['bankTransfer'], message: 'حداقل یکی از شماره کارت، شبا یا حساب را وارد کنید' });
  }
  if (value.type === 'crypto' && !value.crypto) {
    context.addIssue({ code: 'custom', path: ['crypto'], message: 'شبکه و آدرس کیف پول الزامی است' });
  }
  if (value.type === 'online' && !value.online) {
    context.addIssue({ code: 'custom', path: ['online'], message: 'شناسه درگاه پرداخت الزامی است' });
  }
});

export type PaymentMethodInput = z.infer<typeof paymentMethodSchema>;
