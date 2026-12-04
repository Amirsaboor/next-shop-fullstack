import mongoose, { Schema } from 'mongoose';

export const inventoryBalanceSchema = new Schema(
  {
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    // null means the base product; an ObjectId means a specific variant.
    variant: { type: Schema.Types.ObjectId, default: null },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    reserved: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

inventoryBalanceSchema.index({ warehouse: 1, product: 1, variant: 1 }, { unique: true });
inventoryBalanceSchema.index({ product: 1, variant: 1, warehouse: 1 });

const InventoryBalance =
  mongoose.models.InventoryBalance ||
  mongoose.model('InventoryBalance', inventoryBalanceSchema);

export default InventoryBalance;
