import mongoose, { Schema } from 'mongoose';

const methodSnapshotSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true },
    type: { type: String, enum: ['bank_transfer', 'cod', 'online', 'crypto', 'other'], required: true },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false },
);

export const paymentAttemptSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    method: { type: Schema.Types.ObjectId, ref: 'PaymentMethod', required: true },
    methodSnapshot: { type: methodSnapshotSchema, required: true },
    amount: { type: Schema.Types.Decimal128, required: true, min: 0 },
    currency: { type: String, enum: ['TOMAN', 'USDT'], required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed', 'rejected', 'refunded'],
      default: 'pending',
      required: true,
    },
    gatewayTransactionId: { type: String, default: '', trim: true, maxlength: 160 },
    trackingCode: { type: String, default: '', trim: true, maxlength: 100 },
    proofUrl: { type: String, default: '', trim: true, maxlength: 500 },
    txid: { type: String, default: '', trim: true, maxlength: 180 },
    network: { type: String, default: '', trim: true, uppercase: true, maxlength: 40 },
    submittedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: null, trim: true },
  },
  { timestamps: true },
);

paymentAttemptSchema.index({ order: 1, createdAt: -1 });
paymentAttemptSchema.index({ status: 1, createdAt: -1 });
paymentAttemptSchema.index(
  { txid: 1 },
  { unique: true, partialFilterExpression: { txid: { $type: 'string', $gt: '' } } },
);
paymentAttemptSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

const PaymentAttempt =
  mongoose.models.PaymentAttempt ||
  mongoose.model('PaymentAttempt', paymentAttemptSchema);

export default PaymentAttempt;
