import mongoose, { Schema } from 'mongoose';

export const brandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

brandSchema.index({ name: 1 }, { unique: true });

const Brand = mongoose.models.Brand || mongoose.model('Brand', brandSchema);
export default Brand;
