import mongoose, { Schema } from 'mongoose';

const staticPageSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    seoDescription: {
      type: String,
      default: '',
      maxlength: 320,
    },
    content: {
      type: Schema.Types.Mixed,
      required: true,
      default: { type: 'doc', content: [] },
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      required: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

staticPageSchema.index({ status: 1, updatedAt: -1 });

const StaticPage =
  mongoose.models.StaticPage || mongoose.model('StaticPage', staticPageSchema);

export default StaticPage;
