import mongoose, { Schema } from 'mongoose';

const filterConditionSchema = new Schema(
  {
    attributeId: { type: Schema.Types.ObjectId, ref: 'Attribute', required: true },
    values: { type: [{ type: String, trim: true, maxlength: 100 }], required: true, default: [] },
    sortOrder: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false },
);

const filterGroupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    operator: { type: String, enum: ['AND', 'OR'], required: true, default: 'AND' },
    sortOrder: { type: Number, required: true, min: 0, default: 0 },
    conditions: { type: [filterConditionSchema], default: [] },
  },
  { _id: false },
);

export const productFilterConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    isEnabled: { type: Boolean, required: true, default: false },
    operator: { type: String, enum: ['AND', 'OR'], required: true, default: 'AND' },
    groups: { type: [filterGroupSchema], default: [] },
  },
  { timestamps: true },
);

const ProductFilterConfig =
  mongoose.models.ProductFilterConfig ||
  mongoose.model('ProductFilterConfig', productFilterConfigSchema);

export default ProductFilterConfig;
