import { z } from 'zod';

export const shippingMethodSchema = z.object({
  name: z.string().trim().min(2, 'نام روش ارسال الزامی است').max(100),
  code: z.string().trim().min(2).max(50).regex(/^[a-z0-9_-]+$/, 'کد باید با حروف انگلیسی کوچک، عدد یا خط تیره باشد'),
  description: z.string().trim().max(500).optional(),
  price: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  estimatedMinDays: z.number().int().min(1).max(90),
  estimatedMaxDays: z.number().int().min(1).max(90),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => value.estimatedMaxDays >= value.estimatedMinDays, {
  message: 'حداکثر زمان ارسال باید برابر یا بیشتر از حداقل زمان باشد',
  path: ['estimatedMaxDays'],
});

export type ShippingMethodInput = z.infer<typeof shippingMethodSchema>;
