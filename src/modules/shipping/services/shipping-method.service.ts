import 'server-only';

import mongoose from 'mongoose';
import { AppError } from '@/lib/errors/app-error';
import ShippingMethod from '@/modules/shipping/models/shipping-method.model';
import type { ShippingMethodInput } from '@/lib/validations/shipping-method.schema';

export async function listShippingMethods(includeInactive = true) {
  return ShippingMethod.find(includeInactive ? {} : { isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
}

export async function createShippingMethod(input: ShippingMethodInput) {
  const duplicate = await ShippingMethod.findOne({ $or: [{ code: input.code.toLowerCase() }, { name: input.name }] }).lean();
  if (duplicate) throw new AppError(duplicate.code === input.code.toLowerCase() ? 'کد این روش ارسال تکراری است' : 'نام این روش ارسال قبلاً ثبت شده است', 409);
  return ShippingMethod.create({ ...input, code: input.code.toLowerCase(), sortOrder: input.sortOrder ?? 0 });
}

export async function updateShippingMethod(id: string, input: ShippingMethodInput) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه روش ارسال معتبر نیست', 400);
  const method = await ShippingMethod.findById(id);
  if (!method) throw new AppError('روش ارسال پیدا نشد', 404);
  const code = input.code.toLowerCase();
  const duplicate = await ShippingMethod.findOne({ _id: { $ne: id }, $or: [{ code }, { name: input.name }] }).lean();
  if (duplicate) throw new AppError(duplicate.code === code ? 'کد این روش ارسال تکراری است' : 'نام این روش ارسال قبلاً ثبت شده است', 409);
  Object.assign(method, input, { code });
  await method.save();
  return method;
}

export async function setShippingMethodStatus(id: string, isActive: boolean) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه روش ارسال معتبر نیست', 400);
  const method = await ShippingMethod.findByIdAndUpdate(id, { $set: { isActive } }, { new: true });
  if (!method) throw new AppError('روش ارسال پیدا نشد', 404);
  return method;
}
