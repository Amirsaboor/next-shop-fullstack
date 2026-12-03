import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه معتبر نیست');
export const cryptoPaymentSubmissionSchema = z.object({
  txid: z.string().trim().min(10, 'شناسه تراکنش معتبر نیست').max(180).regex(/^[a-zA-Z0-9]+$/, 'شناسه تراکنش فقط باید شامل حروف و عدد باشد'),
  network: z.string().trim().min(2).max(40),
}).strict();
export const reviewPaymentAttemptSchema = z.object({
  status: z.enum(['paid', 'rejected']),
  accountId: objectId.optional(),
}).strict().superRefine((value, context) => {
  if (value.status === 'paid' && !value.accountId) context.addIssue({ code: 'custom', path: ['accountId'], message: 'برای تأیید پرداخت، حساب مقصد دریافت وجه را انتخاب کنید' });
});
