import mongoose from 'mongoose';

import Product from '../src/modules/products/models/product.model.ts';

async function migrateProductCategories() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');

  await mongoose.connect(uri);

  try {
    const result = await Product.updateMany(
      {
        category: { $exists: true, $ne: null },
        $or: [
          { categories: { $exists: false } },
          { categories: { $size: 0 } },
        ],
      },
      [{ $set: { categories: ['$category'] } }],
    );

    console.log('Product category migration completed:', {
      matched: result.matchedCount,
      modified: result.modifiedCount,
    });
  } finally {
    await mongoose.disconnect();
  }
}

migrateProductCategories().catch((error) => {
  console.error('Product category migration failed:', error);
  process.exitCode = 1;
});
