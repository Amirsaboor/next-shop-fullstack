import mongoose, { Schema } from 'mongoose';

const movementTypes = [
  'opening', 'purchase', 'sale', 'reservation', 'reservation_release',
  'transfer_in', 'transfer_out', 'adjustment', 'return',
] as const;

export const inventoryMovementSchema = new Schema(
  {
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, default: null },
    type: { type: String, enum: movementTypes, required: true },
    quantity: { type: Number, required: true, min: 1 },
    balanceBefore: { type: Number, required: true, min: 0 },
    balanceAfter: { type: Number, required: true, min: 0 },
    referenceType: {
      type: String,
      enum: ['order', 'reservation', 'transfer', 'manual', 'purchase'],
      default: 'manual',
    },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    relatedWarehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    idempotencyKey: { type: String, default: null, trim: true },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

inventoryMovementSchema.index({ warehouse: 1, product: 1, createdAt: -1 });
inventoryMovementSchema.index({ referenceType: 1, referenceId: 1 });
inventoryMovementSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

const InventoryMovement =
  mongoose.models.InventoryMovement ||
  mongoose.model('InventoryMovement', inventoryMovementSchema);

export default InventoryMovement;
