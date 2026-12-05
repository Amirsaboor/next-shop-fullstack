import mongoose from 'mongoose';
import { createHash } from 'node:crypto';

import Brand from '../src/modules/brands/models/brand.model.ts';
import Product from '../src/modules/products/models/product.model.ts';

async function migrateBrands() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');
  await mongoose.connect(uri);

  try {
    const names = await Product.distinct('brand', { brand: { $type: 'string', $ne: '' } });
    let linked = 0;

    for (const rawName of names) {
      const name = String(rawName).trim();
      if (!name) continue;
      const hash = createHash('sha1').update(name.toLowerCase()).digest('hex').slice(0, 12);
      const brand = await Brand.findOneAndUpdate(
        { name },
        { $setOnInsert: { name, slug: 'brand-' + hash, isActive: true, sortOrder: 0 } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      const result = await Product.updateMany(
        { brand: name, $or: [{ brandId: { $exists: false } }, { brandId: null }] },
        { $set: { brandId: brand._id } },
      );
      linked += result.modifiedCount;
    }

    console.log('Brand migration completed:', { brands: names.length, linkedProducts: linked });
  } finally {
    await mongoose.disconnect();
  }
}

migrateBrands().catch((error) => {
  console.error('Brand migration failed:', error);
  process.exitCode = 1;
});
