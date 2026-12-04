import 'server-only';

import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import PaymentMethod from '@/modules/payments/models/payment-method.model';
import type { PaymentMethodInput } from '@/lib/validations/payment-method.schema';

export async function listPaymentMethods(includeInactive = true) {
  return PaymentMethod.find(includeInactive ? {} : { isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
}

export async function createPaymentMethod(input: PaymentMethodInput) {
  const duplicate = await PaymentMethod.findOne({
    $or: [{ code: input.code }, { name: input.name }],
  }).lean();
  if (duplicate) {
    throw new AppError(duplicate.code === input.code ? 'کد این روش پرداخت تکراری است' : 'نام این روش پرداخت قبلاً ثبت شده است', 409);
  }

  return PaymentMethod.create({
    ...input,
    code: input.code.toLowerCase(),
    sortOrder: input.sortOrder ?? 0,
  });
}

export async function updatePaymentMethod(id: string, input: PaymentMethodInput) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه روش پرداخت معتبر نیست', 400);
  const method = await PaymentMethod.findById(id);
  if (!method) throw new AppError('روش پرداخت پیدا نشد', 404);

  const duplicate = await PaymentMethod.findOne({
    _id: { $ne: id },
    $or: [{ code: input.code }, { name: input.name }],
  }).lean();
  if (duplicate) {
    throw new AppError(duplicate.code === input.code ? 'کد این روش پرداخت تکراری است' : 'نام این روش پرداخت قبلاً ثبت شده است', 409);
  }

  Object.assign(method, input, { code: input.code.toLowerCase() });
  // A method can change type; remove the previous type's private/configuration fields.
  method.bankTransfer = input.type === 'bank_transfer' ? input.bankTransfer : undefined;
  method.cod = input.type === 'cod' ? input.cod : undefined;
  method.online = input.type === 'online' ? input.online : undefined;
  method.crypto = input.type === 'crypto' ? input.crypto : undefined;
  await method.save();
  return method;
}

export async function setPaymentMethodStatus(id: string, isActive: boolean) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError('شناسه روش پرداخت معتبر نیست', 400);
  const method = await PaymentMethod.findByIdAndUpdate(id, { $set: { isActive } }, { new: true });
  if (!method) throw new AppError('روش پرداخت پیدا نشد', 404);
  return method;
}
