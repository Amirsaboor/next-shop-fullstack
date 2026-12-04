import mongoose from 'mongoose';

import Product from '../src/modules/products/models/product.model.ts';
import Warehouse from '../src/modules/inventory/models/warehouse.model.ts';
import InventoryBalance from '../src/modules/inventory/models/inventory-balance.model.ts';
import InventoryMovement from '../src/modules/inventory/models/inventory-movement.model.ts';

async function migrateInventory() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');

  const warehouseData = {
    code: process.env.INVENTORY_DEFAULT_WAREHOUSE_CODE?.trim().toUpperCase(),
    name: process.env.INVENTORY_DEFAULT_WAREHOUSE_NAME?.trim(),
    province: process.env.INVENTORY_DEFAULT_WAREHOUSE_PROVINCE?.trim(),
    city: process.env.INVENTORY_DEFAULT_WAREHOUSE_CITY?.trim(),
    address: process.env.INVENTORY_DEFAULT_WAREHOUSE_ADDRESS?.trim(),
  };

  const missingFields = Object.entries(warehouseData)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missingFields.length) {
    throw new Error(
      'Set these .env.local values before migration: ' + missingFields.join(', '),
    );
  }

  await mongoose.connect(uri);

  try {
    let warehouse = await Warehouse.findOne({ code: warehouseData.code });
    if (warehouse && !warehouse.isActive) {
      throw new Error('The configured default warehouse exists but is inactive. Activate it before migration.');
    }

    if (!warehouse) {
      warehouse = await Warehouse.create({
        ...warehouseData,
        priority: 0,
        isActive: true,
      });
    }

    const products = await Product.find({})
      .select('_id name productCode stock hasVariants variants')
      .lean();

    const session = await mongoose.startSession();
    let migratedBalances = 0;
    let openingMovements = 0;

    try {
      for (const product of products) {
        const stockItems = product.hasVariants
          ? product.variants.map((variant) => ({
              variant: variant._id,
              quantity: Math.max(0, Math.floor(variant.stock ?? 0)),
              label: variant.sku,
            }))
          : [{
              variant: null,
              quantity: Math.max(0, Math.floor(product.stock ?? 0)),
              label: 'base',
            }];

        for (const item of stockItems) {
          await session.withTransaction(async () => {
            const filter = {
              warehouse: warehouse._id,
              product: product._id,
              variant: item.variant ?? null,
            };

            const result = await InventoryBalance.updateOne(
              filter,
              {
                $setOnInsert: {
                  ...filter,
                  quantity: item.quantity,
                  reserved: 0,
                },
              },
              { upsert: true, session },
            );

            if (result.upsertedCount === 1) {
              migratedBalances += 1;

              if (item.quantity > 0) {
                const idempotencyKey =
                  'opening:' + warehouse._id.toString() + ':' +
                  product._id.toString() + ':' + (item.variant?.toString() ?? 'base');

                const movement = await InventoryMovement.updateOne(
                  { idempotencyKey },
                  {
                    $setOnInsert: {
                      ...filter,
                      type: 'opening',
                      quantity: item.quantity,
                      balanceBefore: 0,
                      balanceAfter: item.quantity,
                      referenceType: 'manual',
                      idempotencyKey,
                      note: 'انتقال موجودی اولیه از فیلد موجودی قدیمی محصول',
                    },
                  },
                  { upsert: true, session },
                );

                if (movement.upsertedCount === 1) openingMovements += 1;
              }
            }
          });
        }
      }
    } finally {
      await session.endSession();
    }

    console.log('Inventory migration completed:', {
      warehouse: warehouse.code,
      products: products.length,
      migratedBalances,
      openingMovements,
      note: 'Legacy Product.stock and Variant.stock fields were not modified.',
    });
  } finally {
    await mongoose.disconnect();
  }
}

migrateInventory().catch((error) => {
  console.error('Inventory migration failed:', error);
  process.exitCode = 1;
});
