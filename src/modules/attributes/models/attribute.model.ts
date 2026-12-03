import mongoose, { Schema } from 'mongoose';

export const attributeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    values: {
      type: [{ type: String, trim: true, maxlength: 100 }],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

attributeSchema.index({ name: 1 }, { unique: true });

const Attribute = mongoose.models.Attribute || mongoose.model('Attribute', attributeSchema);
export default Attribute;
