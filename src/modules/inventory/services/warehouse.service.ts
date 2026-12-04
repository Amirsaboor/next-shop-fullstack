import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import InventoryBalance from '@/modules/inventory/models/inventory-balance.model';
import InventoryReservation from '@/modules/inventory/models/inventory-reservation.model';
import Warehouse from '@/modules/inventory/models/warehouse.model';
import type { CreateWarehouseInput, UpdateWarehouseInput } from '@/lib/validations/warehouse.schema';

async function assertWarehouseCanBeDeactivated(warehouseId: string) {
  const [balanceCount, activeReservationCount] = await Promise.all([
    InventoryBalance.countDocuments({
      warehouse: warehouseId,
      $or: [{ quantity: { $gt: 0 } }, { reserved: { $gt: 0 } }],
    }),
    InventoryReservation.countDocuments({ warehouse: warehouseId, status: { $in: ['active', 'confirmed'] } }),
  ]);

  if (balanceCount > 0 || activeReservationCount > 0) {
    throw new AppError(
      'این انبار هنوز موجودی یا رزرو فعال دارد؛ ابتدا موجودی را منتقل و رزروها را تعیین تکلیف کنید',
      409,
    );
  }
}

export async function listWarehouses() {
  return Warehouse.find().sort({ priority: 1, createdAt: 1, name: 1 }).lean();
}

function normalizeWarehouseLocation(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fa-IR');
}

export async function createWarehouse(input: CreateWarehouseInput) {
  const code = input.code.toUpperCase();
  const existingLocation = await Warehouse.findOne({ isActive: true }).select('city province').lean();
  if (existingLocation && (
    normalizeWarehouseLocation(existingLocation.city) !== normalizeWarehouseLocation(input.city) ||
    normalizeWarehouseLocation(existingLocation.province) !== normalizeWarehouseLocation(input.province)
  )) {
    throw new AppError('تمام انبارها باید در یک شهر و استان باشند', 400);
  }
  const nextPriority = input.priority && input.priority > 0
    ? input.priority
    : ((await Warehouse.find().sort({ priority: -1 }).select('priority').limit(1).lean())[0]?.priority ?? 0) + 1;
  const duplicate = await Warehouse.findOne({
    $or: [{ code }, { name: input.name }, ...(input.priority && input.priority > 0 ? [{ priority: input.priority }] : [])],
  }).lean();

  if (duplicate) {
    throw new AppError(
      duplicate.code === code ? 'کد این انبار قبلاً ثبت شده است' : duplicate.name === input.name ? 'انبار دیگری با این نام وجود دارد' : 'این اولویت قبلاً به انبار دیگری اختصاص داده شده است',
      409,
    );
  }

  return Warehouse.create({ ...input, code, priority: nextPriority });
}

export async function updateWarehouse(warehouseId: string, input: UpdateWarehouseInput) {
  if (!mongoose.isObjectIdOrHexString(warehouseId)) {
    throw new AppError('شناسه انبار معتبر نیست', 400);
  }

  const warehouse = await Warehouse.findById(warehouseId);
  if (!warehouse) throw new AppError('انبار موردنظر پیدا نشد', 404);

  if (input.code || input.name) {
    const duplicateConditions = [
      ...(input.code ? [{ code: input.code.toUpperCase() }] : []),
      ...(input.name ? [{ name: input.name }] : []),
    ];
    const duplicate = await Warehouse.findOne({
      _id: { $ne: warehouseId },
      $or: duplicateConditions,
    }).lean();

    if (duplicate) {
      throw new AppError(
        input.code && duplicate.code === input.code.toUpperCase()
          ? 'کد این انبار قبلاً ثبت شده است'
          : 'انبار دیگری با این نام وجود دارد',
        409,
      );
    }
  }

  if (input.city !== undefined || input.province !== undefined || (input.isActive === true && !warehouse.isActive)) {
    const nextCity = input.city ?? warehouse.city;
    const nextProvince = input.province ?? warehouse.province;
    const otherActiveWarehouses = await Warehouse.find({ _id: { $ne: warehouseId }, isActive: true }).select('city province').lean();
    if (otherActiveWarehouses.some((item) =>
      normalizeWarehouseLocation(item.city) !== normalizeWarehouseLocation(nextCity) ||
      normalizeWarehouseLocation(item.province) !== normalizeWarehouseLocation(nextProvince)
    )) {
      throw new AppError('تمام انبارها باید در یک شهر و استان باشند', 400);
    }
  }

  if (input.priority !== undefined && input.priority !== warehouse.priority) {
    const priorityOwner = await Warehouse.findOne({ _id: { $ne: warehouseId }, priority: input.priority, isActive: true }).lean();
    if (priorityOwner) throw new AppError('این اولویت قبلاً به انبار فعال دیگری اختصاص داده شده است', 409);
  }

  if (input.isActive === true && !warehouse.isActive && input.priority === undefined) {
    const highestPriority = await Warehouse.find({ isActive: true }).sort({ priority: -1 }).select('priority').limit(1).lean();
    warehouse.priority = (highestPriority[0]?.priority ?? 0) + 1;
  }

  if (input.isActive === false && warehouse.isActive) {
    await assertWarehouseCanBeDeactivated(warehouseId);
  }

  Object.assign(warehouse, input);
  if (input.code) warehouse.code = input.code.toUpperCase();
  await warehouse.save();
  return warehouse;
}

export async function deactivateWarehouse(warehouseId: string) {
  if (!mongoose.isObjectIdOrHexString(warehouseId)) {
    throw new AppError('شناسه انبار معتبر نیست', 400);
  }

  const warehouse = await Warehouse.findById(warehouseId);
  if (!warehouse) throw new AppError('انبار موردنظر پیدا نشد', 404);

  await assertWarehouseCanBeDeactivated(warehouseId);

  warehouse.isActive = false;
  await warehouse.save();
  return warehouse;
}
