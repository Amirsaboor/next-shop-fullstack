import mongoose, { Schema } from 'mongoose';

export const inventoryReservationSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderItemIndex: { type: Number, required: true, min: 0 },
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, default: null },
    quantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['active', 'confirmed', 'released', 'consumed', 'expired'],
      default: 'active',
      required: true,
    },
    expiresAt: { type: Date, required: true },
    confirmedAt: { type: Date, default: null },
    releasedAt: { type: Date, default: null },
    expiredAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

inventoryReservationSchema.index(
  { order: 1, orderItemIndex: 1, warehouse: 1, product: 1, variant: 1 },
  { unique: true },
);
inventoryReservationSchema.index({ order: 1, status: 1 });
inventoryReservationSchema.index({ status: 1, expiresAt: 1 });
inventoryReservationSchema.index({ warehouse: 1, product: 1, variant: 1, status: 1 });

const InventoryReservation =
  mongoose.models.InventoryReservation ||
  mongoose.model('InventoryReservation', inventoryReservationSchema);

export default InventoryReservation;
