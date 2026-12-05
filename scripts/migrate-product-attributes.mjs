import mongoose from 'mongoose';
import { createHash } from 'node:crypto';

import Attribute from '../src/modules/attributes/models/attribute.model.ts';
import Product from '../src/modules/products/models/product.model.ts';

async function migrateProductAttributes() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');
  await mongoose.connect(uri);

  try {
    const products = await Product.find({ specifications: { $exists: true, $ne: [] } })
      .select('_id specifications')
      .lean();

    const valuesByName = new Map();
    for (const product of products) {
      for (const specification of product.specifications ?? []) {
        const name = String(specification.name ?? '').trim();
        const value = String(specification.value ?? '').trim();
        if (!name || !value) continue;
        const values = valuesByName.get(name) ?? new Set();
        values.add(value);
        valuesByName.set(name, values);
      }
    }

    const attributeIds = new Map();
    for (const [name, values] of valuesByName) {
      const hash = createHash('sha1').update(name.toLowerCase()).digest('hex').slice(0, 12);
      let attribute = await Attribute.findOne({ name });
      if (!attribute) {
        attribute = await Attribute.create({
          name,
          slug: 'attribute-' + hash,
          values: [...values],
          isActive: true,
          sortOrder: 0,
        });
      } else {
        attribute.values = [...new Set([...attribute.values, ...values])];
        await attribute.save();
      }
      attributeIds.set(name, attribute._id);
    }

    let updated = 0;
    for (const product of products) {
      const mapped = (product.specifications ?? [])
        .map((item) => ({
          attribute: attributeIds.get(String(item.name ?? '').trim()),
          value: String(item.value ?? '').trim(),
        }))
        .filter((item) => item.attribute && item.value);

      if (mapped.length) {
        const result = await Product.updateOne({ _id: product._id }, { $set: { attributes: mapped } });
        updated += result.modifiedCount;
      }
    }

    console.log('Product attribute migration completed:', {
      attributes: attributeIds.size,
      scannedProducts: products.length,
      updatedProducts: updated,
    });
  } finally {
    await mongoose.disconnect();
  }
}

migrateProductAttributes().catch((error) => {
  console.error('Product attribute migration failed:', error);
  process.exitCode = 1;
});
