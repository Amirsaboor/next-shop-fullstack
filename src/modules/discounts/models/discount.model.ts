import mongoose, { Schema } from 'mongoose';

const discountSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, default: null, trim: true, uppercase: true, maxlength: 40 },
  type: { type: String, enum: ['percentage', 'fixed'], required: true },
  value: { type: Number, required: true, min: 0 },
  scope: { type: String, enum: ['all', 'category', 'subcategory', 'brand', 'products'], required: true },
  targetIds: { type: [{ type: Schema.Types.ObjectId }], default: [] },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  minOrderAmount: { type: Number, default: 0, min: 0 },
  maxDiscountAmount: { type: Number, default: null, min: 0 },
  usageLimit: { type: Number, default: null, min: 1 },
  perUserLimit: { type: Number, default: null, min: 1 },
  usageCount: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

discountSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
discountSchema.index({ isActive: 1, startsAt: 1, endsAt: 1 });
discountSchema.index({ scope: 1, targetIds: 1, startsAt: 1, endsAt: 1 });

const Discount = mongoose.models.Discount || mongoose.model('Discount', discountSchema);
export default Discount;
