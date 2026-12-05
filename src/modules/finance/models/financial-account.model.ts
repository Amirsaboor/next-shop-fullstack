import mongoose, { Schema } from 'mongoose';

export const financialAccountSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ['bank', 'cash', 'crypto_wallet'], required: true },
    currency: { type: String, enum: ['TOMAN', 'USDT'], required: true },
    bankName: { type: String, default: '', trim: true, maxlength: 100 },
    accountHolder: { type: String, default: '', trim: true, maxlength: 120 },
    cardNumber: { type: String, default: '', trim: true, maxlength: 30 },
    iban: { type: String, default: '', trim: true, maxlength: 34 },
    walletAddress: { type: String, default: '', trim: true, maxlength: 180 },
    network: { type: String, default: '', trim: true, uppercase: true, maxlength: 40 },
    openingBalance: { type: Schema.Types.Decimal128, default: '0' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

financialAccountSchema.index({ isActive: 1, currency: 1, type: 1 });

const FinancialAccount =
  mongoose.models.FinancialAccount ||
  mongoose.model('FinancialAccount', financialAccountSchema);

export default FinancialAccount;
