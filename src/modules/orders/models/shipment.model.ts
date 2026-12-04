import mongoose, { Schema } from 'mongoose';

const shipmentItemSchema = new Schema(
  {
    orderItemIndex: { type: Number, required: true, min: 0 },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, default: null },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

export const shipmentSchema = new Schema(
  {
    shipmentNumber: { type: String, required: true, unique: true, trim: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    items: { type: [shipmentItemSchema], required: true },
    status: { type: String, enum: ['pending', 'shipped', 'delivered', 'cancelled'], default: 'pending', required: true },
    trackingCode: { type: String, default: '', trim: true, maxlength: 120 },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

shipmentSchema.index({ order: 1, warehouse: 1 }, { unique: true });
shipmentSchema.index({ warehouse: 1, status: 1, createdAt: -1 });

const Shipment = mongoose.models.Shipment || mongoose.model('Shipment', shipmentSchema);
export default Shipment;
