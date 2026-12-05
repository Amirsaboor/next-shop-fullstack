import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\\d]{24}$/i, 'شناسه انتخاب‌شده معتبر نیست');

const discountFields = {
  title: z.string().trim().min(2).max(120),
  code: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_-]+$/).nullable().optional(),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().finite().positive(),
  scope: z.enum(['all', 'category', 'subcategory', 'brand', 'products']),
  targetIds: z.array(objectIdSchema).max(100).default([]),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  minOrderAmount: z.number().finite().min(0).default(0),
  maxDiscountAmount: z.number().finite().positive().nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  perUserLimit: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
};

export const createDiscountSchema = z.object(discountFields).strict().superRefine((discount, context) => {
  if (discount.endsAt <= discount.startsAt) {
    context.addIssue({ code: 'custom', path: ['endsAt'], message: 'تاریخ پایان باید بعد از تاریخ شروع باشد' });
  }
  if (discount.type === 'percentage' && discount.value > 100) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد' });
  }
  if (discount.scope === 'all' && discount.targetIds.length > 0) {
    context.addIssue({ code: 'custom', path: ['targetIds'], message: 'برای تخفیف کل محصولات نیازی به انتخاب هدف نیست' });
  }
  if (discount.scope !== 'all' && discount.targetIds.length === 0) {
    context.addIssue({ code: 'custom', path: ['targetIds'], message: 'حداقل یک هدف برای این محدوده انتخاب کنید' });
  }
  if (new Set(discount.targetIds).size !== discount.targetIds.length) {
    context.addIssue({ code: 'custom', path: ['targetIds'], message: 'هدف تکراری انتخاب شده است' });
  }
});

export const updateDiscountSchema = z.object(discountFields).partial().strict()
  .refine((value) => Object.keys(value).length > 0, 'حداقل یک فیلد برای ویرایش ارسال کنید');

export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
export type UpdateDiscountInput = z.infer<typeof updateDiscountSchema>;
