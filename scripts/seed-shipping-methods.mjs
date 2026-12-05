import mongoose from 'mongoose';
import ShippingMethod from '../src/modules/shipping/models/shipping-method.model.ts';

const shippingMethods = [
  {
    name: 'پست پیشتاز',
    code: 'post-pishtaz',
    description: 'ارسال آزمایشی از طریق پست پیشتاز',
    price: 85000,
    estimatedMinDays: 2,
    estimatedMaxDays: 4,
    sortOrder: 1,
    isActive: true,
  },
  {
    name: 'تیپاکس',
    code: 'tipax',
    description: 'ارسال آزمایشی از طریق تیپاکس',
    price: 120000,
    estimatedMinDays: 1,
    estimatedMaxDays: 3,
    sortOrder: 2,
    isActive: true,
  },
  {
    name: 'پیک شهری',
    code: 'city-courier',
    description: 'ارسال آزمایشی با پیک در محدوده شهر',
    price: 60000,
    estimatedMinDays: 1,
    estimatedMaxDays: 1,
    sortOrder: 3,
    isActive: true,
  },
  {
    name: 'تحویل حضوری',
    code: 'in-person',
    description: 'تحویل حضوری آزمایشی بدون هزینه ارسال',
    price: 0,
    estimatedMinDays: 1,
    estimatedMaxDays: 1,
    sortOrder: 4,
    isActive: true,
  },
];

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Check .env.local first.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to:', mongoose.connection.name);

  for (const method of shippingMethods) {
    await ShippingMethod.findOneAndUpdate(
      { code: method.code },
      { $set: method },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    console.log('Shipping method seeded:', method.name);
  }

  console.log('Shipping methods seeded:', shippingMethods.length);
}

main()
  .catch((error) => {
    console.error('Shipping method seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
