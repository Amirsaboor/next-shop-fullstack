import mongoose, { Schema } from 'mongoose';

const menuItemSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    href: { type: String, required: true, trim: true, maxlength: 500 },
    target: { type: String, enum: ['_self', '_blank'], default: '_self' },
    isActive: { type: Boolean, default: true },
    children: { type: [Schema.Types.Mixed], default: [] },
  },
  { _id: true },
);

const menuSchema = new Schema(
  {
    location: { type: String, enum: ['header', 'footer'], required: true, unique: true },
    items: { type: [menuItemSchema], default: [] },
  },
  { timestamps: true },
);

const Menu = mongoose.models.Menu || mongoose.model('Menu', menuSchema);

export default Menu;
