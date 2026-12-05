import mongoose, { Schema } from 'mongoose';

export const financialTransactionSchema = new Schema(
  {
    account: { type: Schema.Types.ObjectId, ref: 'FinancialAccount', default: null },
    type: {
      type: String,
      enum: ['income', 'expense', 'refund', 'transfer_in', 'transfer_out', 'adjustment'],
      required: true,
    },
    amount: { type: Schema.Types.Decimal128, required: true, min: 0 },
    currency: { type: String, enum: ['TOMAN', 'USDT'], required: true },
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'confirmed' },
    category: { type: String, default: '', trim: true, maxlength: 80 },
    counterpartyName: { type: String, default: '', trim: true, maxlength: 120 },
    referenceType: { type: String, enum: ['payment', 'order', 'manual', 'transfer'], default: 'manual' },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    idempotencyKey: { type: String, default: null, trim: true },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    occurredAt: { type: Date, required: true, default: Date.now },
    dueAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    settledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reversalOf: { type: Schema.Types.ObjectId, ref: 'FinancialTransaction', default: null },
  },
  { timestamps: true },
);

financialTransactionSchema.index({ account: 1, status: 1, occurredAt: -1 });
financialTransactionSchema.index({ type: 1, status: 1, occurredAt: -1 });
financialTransactionSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

const FinancialTransaction =
  mongoose.models.FinancialTransaction ||
  mongoose.model('FinancialTransaction', financialTransactionSchema);

export default FinancialTransaction;
