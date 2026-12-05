import { z } from 'zod';

const warehouseFields = {
  name: z.string().trim().min(2, 'نام انبار حداقل باید ۲ کاراکتر باشد').max(120),
  code: z.string().trim().min(2, 'کد انبار الزامی است').max(24).regex(/^[a-zA-Z0-9_-]+$/, 'کد انبار فقط می‌تواند شامل حروف انگلیسی، عدد، خط تیره و زیرخط باشد'),
  province: z.string().trim().min(2, 'استان الزامی است').max(60),
  city: z.string().trim().min(2, 'شهر الزامی است').max(60),
  address: z.string().trim().min(5, 'آدرس انبار را وارد کنید').max(500),
  postalCode: z.string().trim().max(20).optional(),
  phone: z.string().trim().max(30).optional(),
  priority: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
};

export const createWarehouseSchema = z.object({
  name: warehouseFields.name,
  code: warehouseFields.code,
  province: warehouseFields.province,
  city: warehouseFields.city,
  address: warehouseFields.address,
  postalCode: warehouseFields.postalCode,
  phone: warehouseFields.phone,
  priority: warehouseFields.priority,
}).strict();

export const updateWarehouseSchema = z.object(warehouseFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'حداقل یک فیلد برای ویرایش ارسال کنید');

export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;
