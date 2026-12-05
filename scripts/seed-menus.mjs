import mongoose from 'mongoose';

import Menu from '../src/modules/menus/models/menu.model.ts';

const headerItems = [
  {
    label: 'محصولات',
    href: '/products',
    target: '_self',
    isActive: true,
    children: [
      {
        label: 'لپ‌تاپ و کامپیوتر',
        href: '/categories/computers',
        target: '_self',
        isActive: true,
        children: [
          { label: 'لپ‌تاپ گیمینگ', href: '/categories/gaming-laptops', target: '_self', isActive: true, children: [] },
          { label: 'لپ‌تاپ اداری و دانشجویی', href: '/categories/business-laptops', target: '_self', isActive: true, children: [] },
          { label: 'مانیتور', href: '/categories/monitors', target: '_self', isActive: true, children: [] },
        ],
      },
      {
        label: 'موبایل و تبلت',
        href: '/categories/mobile',
        target: '_self',
        isActive: true,
        children: [
          { label: 'گوشی موبایل', href: '/categories/phones', target: '_self', isActive: true, children: [] },
          { label: 'تبلت', href: '/categories/tablets', target: '_self', isActive: true, children: [] },
        ],
      },
      {
        label: 'لوازم جانبی',
        href: '/categories/peripherals',
        target: '_self',
        isActive: true,
        children: [
          { label: 'کیبورد', href: '/categories/keyboards', target: '_self', isActive: true, children: [] },
          { label: 'ماوس', href: '/categories/mice', target: '_self', isActive: true, children: [] },
          { label: 'هدفون و هدست', href: '/categories/headphones', target: '_self', isActive: true, children: [] },
        ],
      },
    ],
  },
  {
    label: 'برندها',
    href: '/brands',
    target: '_self',
    isActive: true,
    children: [
      { label: 'ASUS', href: '/brands/asus', target: '_self', isActive: true, children: [] },
      { label: 'Lenovo', href: '/brands/lenovo', target: '_self', isActive: true, children: [] },
      { label: 'Apple', href: '/brands/apple', target: '_self', isActive: true, children: [] },
      { label: 'Samsung', href: '/brands/samsung', target: '_self', isActive: true, children: [] },
    ],
  },
  { label: 'پیشنهادهای ویژه', href: '/offers', target: '_self', isActive: true, children: [] },
  { label: 'جدیدترین محصولات', href: '/products?sort=newest', target: '_self', isActive: true, children: [] },
  { label: 'راهنمای خرید', href: '/pages/buying-guide', target: '_self', isActive: true, children: [] },
];

const footerItems = [
  {
    label: 'راهنمای مشتریان',
    href: '/pages/customer-guide',
    target: '_self',
    isActive: true,
    children: [
      { label: 'نحوه ثبت سفارش', href: '/pages/how-to-order', target: '_self', isActive: true, children: [] },
      { label: 'روش‌های ارسال', href: '/pages/shipping', target: '_self', isActive: true, children: [] },
      { label: 'روش‌های پرداخت', href: '/pages/payment-methods', target: '_self', isActive: true, children: [] },
      { label: 'سؤالات متداول', href: '/pages/faq', target: '_self', isActive: true, children: [] },
    ],
  },
  {
    label: 'خدمات پس از فروش',
    href: '/pages/after-sales',
    target: '_self',
    isActive: true,
    children: [
      { label: 'شرایط بازگشت کالا', href: '/pages/return-policy', target: '_self', isActive: true, children: [] },
      { label: 'ضمانت محصولات', href: '/pages/warranty', target: '_self', isActive: true, children: [] },
      { label: 'پیگیری سفارش', href: '/account/orders', target: '_self', isActive: true, children: [] },
    ],
  },
  {
    label: 'آشنایی با فروشگاه',
    href: '/pages/about-us',
    target: '_self',
    isActive: true,
    children: [
      { label: 'درباره ما', href: '/pages/about-us', target: '_self', isActive: true, children: [] },
      { label: 'تماس با ما', href: '/pages/contact-us', target: '_self', isActive: true, children: [] },
      { label: 'قوانین و مقررات', href: '/pages/terms', target: '_self', isActive: true, children: [] },
      { label: 'حریم خصوصی', href: '/pages/privacy', target: '_self', isActive: true, children: [] },
    ],
  },
  {
    label: 'راه‌های ارتباطی',
    href: '/pages/contact-us',
    target: '_self',
    isActive: true,
    children: [
      { label: 'اینستاگرام فروشگاه', href: 'https://www.instagram.com/', target: '_blank', isActive: true, children: [] },
      { label: 'پشتیبانی آنلاین', href: '/pages/contact-us', target: '_self', isActive: true, children: [] },
    ],
  },
];

async function seedMenu(location, items) {
  await Menu.findOneAndUpdate(
    { location },
    { $set: { items } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  console.log((location === 'header' ? 'Header' : 'Footer') + ' menu seeded: ' + items.length + ' main items');
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Check .env.local first.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to:', mongoose.connection.name);

  await seedMenu('header', headerItems);
  await seedMenu('footer', footerItems);
  console.log('Demo header and footer menus seeded successfully.');
}

main()
  .catch((error) => {
    console.error('Menu seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
