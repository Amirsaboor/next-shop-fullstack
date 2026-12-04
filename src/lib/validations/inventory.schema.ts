import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه معتبر نیست');

export const inventoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  warehouseId: objectId.optional(),
  productId: objectId.optional(),
  search: z.string().trim().max(100).optional(),
  stockStatus: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).default('all'),
}).strict();

export const inventoryAdjustmentSchema = z.object({
  warehouseId: objectId,
  productId: objectId,
  variantId: objectId.nullable().optional(),
  change: z.number().int().refine((value) => value !== 0, 'مقدار تغییر نمی‌تواند صفر باشد'),
  note: z.string().trim().min(3, 'علت اصلاح موجودی را وارد کنید').max(500),
}).strict();

export const inventoryTransferSchema = z.object({
  fromWarehouseId: objectId,
  toWarehouseId: objectId,
  items: z.array(z.object({
    productId: objectId,
    variantId: objectId.nullable().optional(),
    quantity: z.number().int().min(1),
  }).strict()).min(1).max(100),
  note: z.string().trim().max(500).optional(),
}).strict().refine((value) => value.fromWarehouseId !== value.toWarehouseId, {
  message: 'انبار مبدأ و مقصد باید متفاوت باشند',
  path: ['toWarehouseId'],
});

export const inventoryMovementQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  warehouseId: objectId.optional(),
  productId: objectId.optional(),
  type: z.enum([
    'all', 'opening', 'purchase', 'sale', 'reservation',
    'reservation_release', 'transfer_in', 'transfer_out', 'adjustment', 'return',
  ]).default('all'),
}).strict();

export type InventoryAdjustmentInput = z.infer<typeof inventoryAdjustmentSchema>;
export type InventoryTransferInput = z.infer<typeof inventoryTransferSchema>;
