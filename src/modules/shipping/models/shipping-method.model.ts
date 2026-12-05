import mongoose, { Schema } from 'mongoose';

export const shippingMethodSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  code: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
  description: { type: String, trim: true, default: '', maxlength: 500 },
  price: { type: Number, required: true, min: 0 },
  estimatedMinDays: { type: Number, required: true, min: 1 },
  estimatedMaxDays: { type: Number, required: true, min: 1 },
  sortOrder: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

shippingMethodSchema.index({ code: 1 }, { unique: true });
shippingMethodSchema.index({ isActive: 1, sortOrder: 1 });

const ShippingMethod = mongoose.models.ShippingMethod || mongoose.model('ShippingMethod', shippingMethodSchema);
export default ShippingMethod;
