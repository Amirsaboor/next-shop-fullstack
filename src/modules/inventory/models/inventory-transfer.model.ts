import mongoose, { Schema } from 'mongoose';

const transferItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, default: null },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const inventoryTransferSchema = new Schema(
  {
    transferNumber: { type: String, required: true, unique: true, trim: true },
    fromWarehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    toWarehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    items: { type: [transferItemSchema], required: true },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

inventoryTransferSchema.index({ fromWarehouse: 1, createdAt: -1 });
inventoryTransferSchema.index({ toWarehouse: 1, createdAt: -1 });

const InventoryTransfer =
  mongoose.models.InventoryTransfer ||
  mongoose.model('InventoryTransfer', inventoryTransferSchema);

export default InventoryTransfer;
