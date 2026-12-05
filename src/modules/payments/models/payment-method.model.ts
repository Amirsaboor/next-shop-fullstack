import mongoose, { Schema } from 'mongoose';

const bankTransferConfigSchema = new Schema(
  {
    bankName: { type: String, trim: true, default: '', maxlength: 100 },
    accountHolder: { type: String, trim: true, default: '', maxlength: 120 },
    cardNumber: { type: String, trim: true, default: '', maxlength: 30 },
    iban: { type: String, trim: true, default: '', maxlength: 34 },
    accountNumber: { type: String, trim: true, default: '', maxlength: 40 },
  },
  { _id: false },
);

const cryptoConfigSchema = new Schema(
  {
    asset: { type: String, trim: true, uppercase: true, default: 'USDT' },
    network: { type: String, trim: true, uppercase: true, required: true, maxlength: 40 },
    walletAddress: { type: String, trim: true, required: true, maxlength: 180 },
  },
  { _id: false },
);

const onlineConfigSchema = new Schema(
  {
    providerCode: { type: String, trim: true, required: true, maxlength: 60 },
  },
  { _id: false },
);

const codConfigSchema = new Schema(
  {
    maxOrderAmount: { type: Number, min: 0, default: null },
    instructions: { type: String, trim: true, default: '', maxlength: 500 },
  },
  { _id: false },
);

export const paymentMethodSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    code: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
    type: {
      type: String,
      enum: ['bank_transfer', 'cod', 'online', 'crypto', 'other'],
      required: true,
    },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    bankTransfer: { type: bankTransferConfigSchema, default: undefined },
    crypto: { type: cryptoConfigSchema, default: undefined },
    online: { type: onlineConfigSchema, default: undefined },
    cod: { type: codConfigSchema, default: undefined },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

paymentMethodSchema.index({ code: 1 }, { unique: true });
paymentMethodSchema.index({ isActive: 1, sortOrder: 1 });

const PaymentMethod =
  mongoose.models.PaymentMethod ||
  mongoose.model('PaymentMethod', paymentMethodSchema);

export default PaymentMethod;
