import mongoose from 'mongoose';
import Product from '../src/modules/products/models/product.model.ts';

async function migrateProductAttributeValues() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');
  await mongoose.connect(uri);

  try {
    const products = await Product.collection.find({ 'attributes.value': { $exists: true } }).toArray();
    const operations = products.map((product) => ({
      updateOne: {
        filter: { _id: product._id },
        update: {
          $set: {
            attributes: (product.attributes ?? []).map((item) => ({
              attribute: item.attribute,
              values: item.values?.length ? item.values : item.value ? [item.value] : [],
            })),
          },
        },
      },
    })).filter((operation) => operation.updateOne.update.$set.attributes.every((item) => item.values.length > 0));

    if (operations.length) await Product.collection.bulkWrite(operations);
    console.log('Product attribute values migration completed:', {
      scannedProducts: products.length,
      updatedProducts: operations.length,
      skippedProducts: products.length - operations.length,
    });
  } finally {
    await mongoose.disconnect();
  }
}

migrateProductAttributeValues().catch((error) => {
  console.error('Product attribute values migration failed:', error);
  process.exitCode = 1;
});
