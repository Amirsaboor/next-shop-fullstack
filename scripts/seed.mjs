import mongoose from 'mongoose';
import { promisify } from 'node:util';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';

import Category from '../src/modules/categories/models/category.model.ts';
import Product from '../src/modules/products/models/product.model.ts';
import User from '../src/modules/users/models/user.model.ts';
import Address from '../src/modules/addresses/models/address.model.ts';
import Order from '../src/modules/orders/models/order.model.ts';
import Cart from '../src/modules/cart/models/cart.model.ts';
import Brand from '../src/modules/brands/models/brand.model.ts';
import Attribute from '../src/modules/attributes/models/attribute.model.ts';
import Warehouse from '../src/modules/inventory/models/warehouse.model.ts';
import InventoryBalance from '../src/modules/inventory/models/inventory-balance.model.ts';
import InventoryReservation from '../src/modules/inventory/models/inventory-reservation.model.ts';
import InventoryMovement from '../src/modules/inventory/models/inventory-movement.model.ts';
import InventoryTransfer from '../src/modules/inventory/models/inventory-transfer.model.ts';
import Shipment from '../src/modules/orders/models/shipment.model.ts';
import PaymentMethod from '../src/modules/payments/models/payment-method.model.ts';
import PaymentAttempt from '../src/modules/payments/models/payment-attempt.model.ts';
import FinancialAccount from '../src/modules/finance/models/financial-account.model.ts';
import FinancialTransaction from '../src/modules/finance/models/financial-transaction.model.ts';

const scrypt = promisify(scryptCallback);
const DEMO_PASSWORD = 'Demo@12345';

const categoryRows = [
  ['computers', 'کامپیوتر و لپ‌تاپ', null],
  ['mobile', 'موبایل و تبلت', null],
  ['audio', 'صوتی و تصویری', null],
  ['peripherals', 'لوازم جانبی', null],
  ['storage', 'ذخیره‌سازی اطلاعات', null],
  ['network', 'تجهیزات شبکه', null],

  ['laptops', 'لپ‌تاپ', 'computers'],
  ['components', 'قطعات کامپیوتر', 'computers'],
  ['monitors', 'مانیتور', 'computers'],
  ['gaming-laptops', 'لپ‌تاپ گیمینگ', 'laptops'],
  ['business-laptops', 'لپ‌تاپ اداری و دانشجویی', 'laptops'],
  ['asus-gaming', 'لپ‌تاپ گیمینگ ایسوس', 'gaming-laptops'],
  ['asus-tuf-series', 'سری TUF ایسوس', 'asus-gaming'],
  ['lenovo-gaming', 'لپ‌تاپ گیمینگ لنوو', 'gaming-laptops'],
  ['lenovo-business', 'لپ‌تاپ اداری لنوو', 'business-laptops'],
  ['graphics-cards', 'کارت گرافیک', 'components'],
  ['nvidia-cards', 'کارت گرافیک انویدیا', 'graphics-cards'],
  ['gaming-monitors', 'مانیتور گیمینگ', 'monitors'],

  ['phones', 'گوشی موبایل', 'mobile'],
  ['tablets', 'تبلت', 'mobile'],
  ['android-phones', 'گوشی اندرویدی', 'phones'],
  ['iphone', 'گوشی آیفون', 'phones'],
  ['samsung-phones', 'گوشی سامسونگ', 'android-phones'],
  ['samsung-galaxy-s-series', 'سری Galaxy S سامسونگ', 'samsung-phones'],
  ['samsung-galaxy-a-series', 'سری Galaxy A سامسونگ', 'samsung-phones'],
  ['xiaomi-phones', 'گوشی شیائومی', 'android-phones'],
  ['android-tablets', 'تبلت اندرویدی', 'tablets'],
  ['samsung-tablets', 'تبلت سامسونگ', 'android-tablets'],

  ['headphones', 'هدفون و هدست', 'audio'],
  ['speakers', 'اسپیکر', 'audio'],
  ['wireless-headphones', 'هدفون بی‌سیم', 'headphones'],
  ['wired-headphones', 'هدفون باسیم', 'headphones'],
  ['noise-cancelling', 'هدفون نویز کنسلینگ', 'wireless-headphones'],
  ['gaming-headsets', 'هدست گیمینگ', 'headphones'],
  ['bluetooth-speakers', 'اسپیکر بلوتوثی', 'speakers'],
  ['portable-speakers', 'اسپیکر قابل حمل', 'bluetooth-speakers'],

  ['keyboards', 'کیبورد', 'peripherals'],
  ['mice', 'ماوس', 'peripherals'],
  ['mechanical-keyboards', 'کیبورد مکانیکی', 'keyboards'],
  ['membrane-keyboards', 'کیبورد معمولی', 'keyboards'],
  ['gaming-keyboards', 'کیبورد گیمینگ', 'mechanical-keyboards'],
  ['wireless-mice', 'ماوس بی‌سیم', 'mice'],
  ['gaming-mice', 'ماوس گیمینگ', 'wireless-mice'],

  ['ssd', 'حافظه SSD', 'storage'],
  ['external-drives', 'هارد اکسترنال', 'storage'],
  ['nvme-ssd', 'اس اس دی NVMe', 'ssd'],
  ['pcie4-ssd', 'اس اس دی PCIe 4.0', 'nvme-ssd'],
  ['portable-ssd', 'اس اس دی قابل حمل', 'ssd'],

  ['routers', 'روتر و مودم', 'network'],
  ['switches', 'سوئیچ شبکه', 'network'],
  ['wifi6-routers', 'روتر Wi-Fi 6', 'routers'],
  ['mesh-routers', 'روتر مش', 'wifi6-routers'],
];

const productRows = [
  { code:'LAP-AS-001', slug:'asus-tuf-a15', name:'لپ‌تاپ ایسوس TUF Gaming A15', category:'asus-tuf-series', brand:'ASUS', price:58900000, old:62900000, stock:8, tags:['لپ‌تاپ','گیمینگ','ایسوس'], specs:[['پردازنده','AMD Ryzen 7'],['حافظه رم','16GB'],['حافظه','512GB SSD'],['نمایشگر','15.6 اینچ'],['گرافیک','RTX 4060']] },
  { code:'LAP-AS-002', slug:'asus-rog-strix-g16', name:'لپ‌تاپ ایسوس ROG Strix G16', category:'asus-gaming', brand:'ASUS', price:89900000, old:94900000, stock:4, tags:['ROG','گیمینگ'], specs:[['پردازنده','Intel Core i7'],['حافظه رم','32GB'],['حافظه','1TB SSD'],['گرافیک','RTX 4070']] },
  { code:'LAP-LN-001', slug:'lenovo-legion-5', name:'لپ‌تاپ لنوو Legion 5', category:'lenovo-gaming', brand:'Lenovo', price:74900000, old:78900000, stock:6, tags:['لنوو','گیمینگ'], specs:[['پردازنده','AMD Ryzen 7'],['حافظه رم','16GB'],['حافظه','1TB SSD'],['گرافیک','RTX 4060']] },
  { code:'LAP-LN-002', slug:'lenovo-ideapad-slim-5', name:'لپ‌تاپ لنوو IdeaPad Slim 5', category:'lenovo-business', brand:'Lenovo', price:42900000, old:44900000, stock:11, tags:['اداری','دانشجویی'], specs:[['پردازنده','Intel Core i5'],['حافظه رم','16GB'],['حافظه','512GB SSD']] },
  { code:'GPU-NV-001', slug:'asus-dual-rtx-4060', name:'کارت گرافیک ASUS Dual RTX 4060', category:'nvidia-cards', brand:'ASUS', price:28900000, old:30900000, stock:7, tags:['گرافیک','NVIDIA'], specs:[['حافظه گرافیکی','8GB'],['نوع حافظه','GDDR6'],['درگاه','PCIe 4.0']] },
  { code:'GPU-NV-002', slug:'msi-rtx-4070-super', name:'کارت گرافیک MSI RTX 4070 SUPER', category:'nvidia-cards', brand:'MSI', price:56900000, old:59900000, stock:3, tags:['گرافیک','گیمینگ'], specs:[['حافظه گرافیکی','12GB'],['نوع حافظه','GDDR6X']] },
  { code:'MON-001', slug:'lg-ultragear-27', name:'مانیتور گیمینگ LG UltraGear 27', category:'gaming-monitors', brand:'LG', price:16900000, old:18200000, stock:9, tags:['مانیتور','گیمینگ'], specs:[['اندازه','27 اینچ'],['رزولوشن','QHD'],['نرخ نوسازی','165Hz']] },

  { code:'MOB-SA-001', slug:'samsung-galaxy-s24', name:'گوشی سامسونگ Galaxy S24', category:'samsung-galaxy-s-series', brand:'Samsung', price:45900000, old:48900000, stock:12, tags:['سامسونگ','موبایل'], specs:[['حافظه','256GB'],['رم','8GB'],['نمایشگر','6.2 اینچ']] },
  { code:'MOB-SA-002', slug:'samsung-galaxy-a55', name:'گوشی سامسونگ Galaxy A55', category:'samsung-galaxy-a-series', brand:'Samsung', price:21900000, old:22900000, stock:15, tags:['سامسونگ','میان‌رده'], specs:[['حافظه','256GB'],['رم','8GB'],['باتری','5000mAh']] },
  { code:'MOB-XI-001', slug:'xiaomi-redmi-note-13-pro', name:'گوشی شیائومی Redmi Note 13 Pro', category:'xiaomi-phones', brand:'Xiaomi', price:18900000, old:19900000, stock:10, tags:['شیائومی','موبایل'], specs:[['حافظه','256GB'],['رم','8GB'],['دوربین','200MP']] },
  { code:'MOB-IP-001', slug:'iphone-15-128', name:'گوشی Apple iPhone 15', category:'iphone', brand:'Apple', price:62900000, old:65900000, stock:5, tags:['آیفون','اپل'], specs:[['حافظه','128GB'],['نمایشگر','6.1 اینچ']] },
  { code:'TAB-SA-001', slug:'samsung-tab-s9-fe', name:'تبلت سامسونگ Galaxy Tab S9 FE', category:'samsung-tablets', brand:'Samsung', price:27900000, old:29900000, stock:6, tags:['تبلت','سامسونگ'], specs:[['نمایشگر','10.9 اینچ'],['حافظه','128GB'],['قلم','پشتیبانی می‌کند']] },

  { code:'AUD-001', slug:'sony-wh1000xm5', name:'هدفون بی‌سیم Sony WH-1000XM5', category:'noise-cancelling', brand:'Sony', price:15900000, old:16900000, stock:8, tags:['هدفون','نویز کنسلینگ'], specs:[['اتصال','Bluetooth'],['حذف نویز','فعال'],['شارژدهی','30 ساعت']] },
  { code:'AUD-002', slug:'soundcore-q45', name:'هدفون Anker Soundcore Space Q45', category:'noise-cancelling', brand:'Anker', price:6900000, old:7500000, stock:14, tags:['هدفون','بی‌سیم'], specs:[['اتصال','Bluetooth 5.3'],['شارژدهی','50 ساعت']] },
  { code:'AUD-003', slug:'hyperx-cloud-iii', name:'هدست گیمینگ HyperX Cloud III', category:'gaming-headsets', brand:'HyperX', price:6200000, old:6700000, stock:7, tags:['هدست','گیمینگ'], specs:[['اتصال','باسیم'],['درایور','53mm']] },
  { code:'SPK-001', slug:'jbl-flip-6', name:'اسپیکر قابل حمل JBL Flip 6', category:'portable-speakers', brand:'JBL', price:5900000, old:6400000, stock:9, tags:['اسپیکر','بلوتوث'], specs:[['توان','30W'],['مقاومت','IP67'],['اتصال','Bluetooth']] },

  { code:'KEY-001', slug:'redragon-k552', name:'کیبورد مکانیکی Redragon K552', category:'gaming-keyboards', brand:'Redragon', price:2450000, old:2700000, stock:20, tags:['کیبورد','مکانیکی','گیمینگ'], specs:[['نوع سوییچ','قرمز'],['نورپردازی','RGB'],['اتصال','USB']] },
  { code:'KEY-002', slug:'logitech-mx-keys-mini', name:'کیبورد Logitech MX Keys Mini', category:'membrane-keyboards', brand:'Logitech', price:6500000, old:6900000, stock:6, tags:['کیبورد','بی‌سیم'], specs:[['اتصال','Bluetooth'],['چیدمان','Compact']] },
  { code:'MOU-001', slug:'logitech-g-pro-x-superlight', name:'ماوس گیمینگ Logitech G Pro X Superlight', category:'gaming-mice', brand:'Logitech', price:7900000, old:8500000, stock:5, tags:['ماوس','گیمینگ'], specs:[['وزن','63g'],['حسگر','HERO'],['اتصال','بی‌سیم']] },
  { code:'MOU-002', slug:'logitech-m650', name:'ماوس بی‌سیم Logitech Signature M650', category:'wireless-mice', brand:'Logitech', price:1850000, old:2050000, stock:18, tags:['ماوس','اداری'], specs:[['اتصال','Bluetooth / USB'],['طراحی','ارگونومیک']] },

  { code:'SSD-001', slug:'samsung-990-pro-1tb', name:'SSD سامسونگ 990 PRO ظرفیت 1 ترابایت', category:'pcie4-ssd', brand:'Samsung', price:8900000, old:9600000, stock:13, tags:['SSD','NVMe'], specs:[['ظرفیت','1TB'],['رابط','PCIe 4.0'],['سرعت خواندن','7450MB/s']] },
  { code:'SSD-002', slug:'wd-black-sn850x-2tb', name:'SSD وسترن دیجیتال Black SN850X ظرفیت 2 ترابایت', category:'pcie4-ssd', brand:'Western Digital', price:14900000, old:15900000, stock:4, tags:['SSD','گیمینگ'], specs:[['ظرفیت','2TB'],['رابط','PCIe 4.0']] },
  { code:'SSD-003', slug:'sandisk-extreme-portable-1tb', name:'SSD اکسترنال SanDisk Extreme ظرفیت 1 ترابایت', category:'portable-ssd', brand:'SanDisk', price:7200000, old:7800000, stock:9, tags:['SSD','قابل حمل'], specs:[['ظرفیت','1TB'],['رابط','USB-C'],['مقاومت','IP65']] },

  { code:'NET-001', slug:'tp-link-archer-ax55', name:'روتر TP-Link Archer AX55', category:'mesh-routers', brand:'TP-Link', price:5300000, old:5700000, stock:10, tags:['روتر','Wi-Fi 6'], specs:[['استاندارد','Wi-Fi 6'],['سرعت','AX3000'],['پورت','Gigabit']] },
  { code:'NET-002', slug:'asus-rt-ax86u', name:'روتر ASUS RT-AX86U Pro', category:'wifi6-routers', brand:'ASUS', price:11900000, old:12900000, stock:3, tags:['روتر','گیمینگ'], specs:[['استاندارد','Wi-Fi 6'],['سرعت','AX5700']] },
];

const userRows = [
  ['demo.nima','نیما','احمدی','09121110001','nima.demo@example.com'],
  ['demo.sara','سارا','محمدی','09121110002','sara.demo@example.com'],
  ['demo.reza','رضا','کریمی','09121110003','reza.demo@example.com'],
  ['demo.mina','مینا','حسینی','09121110004','mina.demo@example.com'],
  ['demo.armin','آرمین','جعفری','09121110005','armin.demo@example.com'],
];

const addressRows = [
  ['خانه','تهران','تهران','خیابان ولیعصر، خیابان بهشتی، پلاک ۲۱'],
  ['محل کار','تهران','تهران','میدان ونک، خیابان گاندی، پلاک ۸'],
  ['خانه','اصفهان','اصفهان','خیابان چهارباغ بالا، کوچه ۱۲، پلاک ۴'],
  ['خانه','خراسان رضوی','مشهد','بلوار سجاد، خیابان بهار، پلاک ۱۷'],
  ['خانه','فارس','شیراز','بلوار چمران، کوچه نارون، پلاک ۳'],
];

const orderStatuses = [
  ['delivered','paid'], ['shipped','paid'], ['processing','paid'],
  ['paid','paid'], ['pending_payment','pending'], ['cancelled','cancelled'],
  ['delivered','paid'], ['processing','paid'], ['pending_payment','pending'],
  ['shipped','paid'],
];

async function makePasswordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return salt + ':' + key.toString('hex');
}

async function seedCategories() {
  const ids = new Map();
  for (let index = 0; index < categoryRows.length; index += 1) {
    const [slug, name, parentSlug] = categoryRows[index];
    const parent = parentSlug ? ids.get(parentSlug) : null;
    if (parentSlug && !parent) throw new Error('Parent category missing: ' + parentSlug);
    const category = await Category.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name, slug, parent, description: 'مجموعه محصولات ' + name, isActive: true, sortOrder: index + 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    ids.set(slug, category._id);
  }
  console.log('Categories:', ids.size);
  return ids;
}


async function seedBrandsAndAttributes() {
  const brands = new Map();
  for (const [index, name] of [...new Set(productRows.map((row) => row.brand))].entries()) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const brand = await Brand.findOneAndUpdate(
      { name },
      { $setOnInsert: { name, slug, isActive: true, sortOrder: index + 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    brands.set(name, brand._id);
  }

  const attributeNames = [...new Set(productRows.flatMap((row) => row.specs.map(([name]) => name)))];
  const attributes = new Map();
  for (const [index, name] of attributeNames.entries()) {
    const values = [...new Set(productRows.flatMap((row) =>
      row.specs.filter(([specName]) => specName === name).map(([, value]) => value),
    ))];
    const attribute = await Attribute.findOneAndUpdate(
      { name },
      { $set: { values, isActive: true }, $setOnInsert: { name, slug: 'demo-spec-' + (index + 1), sortOrder: index + 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    attributes.set(name, attribute._id);
  }

  console.log('Brands:', brands.size, '| Attributes:', attributes.size);
  return { brands, attributes };
}

async function seedProducts(categoryIds, brandIds, attributeIds) {
  const products = [];
  for (let index = 0; index < productRows.length; index += 1) {
    const row = productRows[index];
    const category = categoryIds.get(row.category);
    if (!category) throw new Error('Product category missing: ' + row.category);
    const hasVariants = index % 5 === 0;
    const variants = hasVariants ? [
      { name: 'مشکی', sku: row.code + '-BLK', attributes: [{ name: 'رنگ', value: 'مشکی' }], price: row.price, compareAtPrice: row.old, stock: Math.max(10, row.stock * 2), isActive: true },
      { name: 'نقره‌ای', sku: row.code + '-SLV', attributes: [{ name: 'رنگ', value: 'نقره‌ای' }], price: row.price + 150000, compareAtPrice: row.old + 150000, stock: Math.max(10, row.stock * 2), isActive: true },
    ] : [];
    const imageUrl = 'https://placehold.co/600x600/png?text=' + encodeURIComponent(row.brand + ' ' + row.code);
    const product = await Product.findOneAndUpdate(
      { productCode: row.code },
      { $set: { brandId: brandIds.get(row.brand), attributes: row.specs.map(([name, value]) => ({ attribute: attributeIds.get(name), values: [value] })) }, $setOnInsert: {
        name: row.name, productCode: row.code, slug: row.slug,
        description: row.name + '؛ مناسب استفاده روزمره و حرفه‌ای. این رکورد نمونه برای آزمایش فروشگاه است.',
        summary: row.name + ' با مشخصات متنوع و ضمانت اصالت کالا',
        category, categories: [category], brand: row.brand,
        images: [{ url: imageUrl, alt: row.name, isPrimary: true }],
        specifications: row.specs.map(([name, value]) => ({ name, value })),
        price: row.price, compareAtPrice: row.old, stock: row.stock,
        hasVariants, variants, tags: row.tags,
        isFeatured: index % 4 === 0, isActive: true, sortOrder: index + 1,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    products.push(product);
  }
  console.log('Products:', products.length);
  return products;
}

async function seedUsers() {
  const users = [];
  const passwordHash = await makePasswordHash(DEMO_PASSWORD);
  for (const [username, firstName, lastName, mobile, email] of userRows) {
    const user = await User.findOneAndUpdate(
      { username },
      { $setOnInsert: { firstName, lastName, username, mobile, email, passwordHash, role: 'customer', isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    users.push(user);
  }
  console.log('Demo customers:', users.length);
  return users;
}

async function seedAddresses(users) {
  const addresses = [];
  for (let index = 0; index < users.length; index += 1) {
    const [label, province, city, address] = addressRows[index];
    const doc = await Address.findOneAndUpdate(
      { user: users[index]._id, label },
      { $setOnInsert: {
        user: users[index]._id, label, recipientName: users[index].firstName + ' ' + users[index].lastName,
        mobile: users[index].mobile, province, city,
        postalCode: String(9130000000 + index * 1379), address,
        plaque: String(index + 10), unit: index % 2 ? '۲' : '۱', isDefault: true,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    addresses.push(doc);
  }
  console.log('Addresses:', addresses.length);
  return addresses;
}

async function seedOrders(users, addresses, products) {
  let created = 0;
  let skipped = 0;

  for (let index = 0; index < orderStatuses.length; index += 1) {
    const userIndex = index % users.length;
    const productA = products[(index * 2) % products.length];
    const productB = products[(index * 2 + 3) % products.length];
    const quantityA = (index % 3) + 1;
    const quantityB = index % 2 === 0 ? 1 : 2;
    const items = [productA, productB].map((product, itemIndex) => {
      const quantity = itemIndex === 0 ? quantityA : quantityB;
      const selectedVariant = product.hasVariants ? product.variants[0] : null;
      const unitPrice = selectedVariant?.price ?? product.price;
      return {
        product: product._id,
        productCode: product.productCode,
        name: product.name,
        slug: product.slug,
        image: product.images?.[0]?.url ?? null,
        variant: selectedVariant ? {
          id: selectedVariant._id.toString(),
          name: selectedVariant.name,
          sku: selectedVariant.sku,
          attributes: selectedVariant.attributes.map((attribute) => ({
            name: attribute.name,
            value: attribute.value,
          })),
        } : { id: null, name: null, sku: null, attributes: [] },
        quantity,
        unitPrice,
        compareAtPrice: selectedVariant?.compareAtPrice ?? product.compareAtPrice ?? null,
        lineTotal: unitPrice * quantity,
      };
    });

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const discount = index % 4 === 0 ? Math.round(subtotal * 0.05) : 0;
    const shippingCost = index % 3 === 0 ? 0 : 85000;
    const total = subtotal + shippingCost - discount;
    const [status, paymentStatus] = orderStatuses[index];
    const address = addresses[userIndex];
    const daysAgo = [2, 5, 8, 12, 16, 20, 25, 31, 38, 44][index];
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const orderNumber = 'DEMO-' + String(2026000 + index + 1);

    const existingOrder = await Order.findOne({ orderNumber }).select('_id').lean();
    if (existingOrder) {
      skipped += 1;
      continue;
    }

    try {
      await Order.create({
        user: users[userIndex]._id,
        orderNumber,
        items,
        shippingAddress: {
          label: address.label,
          recipientName: address.recipientName,
          mobile: address.mobile,
          province: address.province,
          city: address.city,
          postalCode: address.postalCode,
          address: address.address,
          plaque: address.plaque,
          unit: address.unit,
        },
        subtotal,
        shippingCost,
        discount,
        total,
        currency: 'TOMAN',
        status,
        payment: {
          provider: 'demo',
          status: paymentStatus,
          transactionId: paymentStatus === 'paid' ? 'DEMO-TXN-' + index : '',
          paidAt: paymentStatus === 'paid' ? createdAt : null,
        },
        customerNote: index % 3 === 0 ? 'لطفاً قبل از ارسال تماس گرفته شود.' : '',
        createdAt,
        updatedAt: createdAt,
      });

      created += 1;
      console.log('Created order:', orderNumber, status, paymentStatus);
    } catch (error) {
      console.error('Failed to create order:', orderNumber, error);
      throw error;
    }
  }

  const totalDemoOrders = await Order.countDocuments({
    orderNumber: { $regex: /^DEMO-2026/ },
  });

  console.log('Orders created in this run:', created);
  console.log('Existing demo orders skipped:', skipped);
  console.log('Total demo orders in database:', totalDemoOrders);

  if (totalDemoOrders < orderStatuses.length) {
    throw new Error(
      'Expected at least ' + orderStatuses.length +
      ' demo orders, but found ' + totalDemoOrders,
    );
  }
}
async function seedCarts(users, products) {
  for (let index = 0; index < 2; index += 1) {
    const user = users[index];
    const selected = [products[(index + 5) % products.length], products[(index + 9) % products.length]];
    await Cart.findOneAndUpdate(
      { user: user._id },
      { $setOnInsert: {
        user: user._id,
        items: selected.map((product, itemIndex) => ({ product: product._id, variantId: product.hasVariants ? product.variants[0]._id.toString() : null, quantity: itemIndex + 1 })),
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }
  console.log('Carts: 2 demo customer carts ensured');
}


async function seedInventoryOperations(products) {
  const warehouseRows = [
    { code: 'DEMO-THR', name: 'انبار آزمایشی تهران', province: 'تهران', city: 'تهران', address: 'تهران، خیابان نمونه', priority: 1 },
    { code: 'DEMO-THR-2', name: 'انبار آزمایشی تهران - ۲', province: 'تهران', city: 'تهران', address: 'تهران، خیابان نمونه، انبار دوم', priority: 2 },
  ];
  await Warehouse.updateOne(
    { code: 'DEMO-MHD' },
    { $set: { code: 'DEMO-THR-2', name: 'انبار آزمایشی تهران - ۲', province: 'تهران', city: 'تهران', address: 'تهران، خیابان نمونه، انبار دوم', priority: 2, isActive: true } },
  );

  const warehouses = [];
  for (const row of warehouseRows) {
    warehouses.push(await Warehouse.findOneAndUpdate(
      { code: row.code },
      { $set: { ...row, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ));
  }
  const [warehouseOne, warehouseTwo] = warehouses;

  for (const product of products) {
    const variants = product.hasVariants ? product.variants.map((variant) => variant._id) : [null];
    for (const variant of variants) {
      for (const warehouse of warehouses) {
        await InventoryBalance.findOneAndUpdate(
          { warehouse: warehouse._id, product: product._id, variant },
          { $set: { quantity: 100, reserved: 0 } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      }
    }
  }

  const orders = await Order.find({ orderNumber: { $regex: /^DEMO-2026/ } }).sort({ orderNumber: 1 });
  const reserved = new Map();
  const consumed = new Map();

  for (const order of orders) {
    const warehouse = warehouseOne;
    const shipmentItems = [];
    for (const [index, item] of order.items.entries()) {
      const variant = item.variant?.id ? new mongoose.Types.ObjectId(item.variant.id) : null;
      item.allocations = [{ warehouse: warehouse._id, quantity: item.quantity }];
      const key = warehouse._id + ':' + item.product + ':' + (variant ?? 'base');
      const status = order.status === 'cancelled' ? 'released'
        : order.status === 'pending_payment' ? 'active'
        : ['shipped', 'delivered'].includes(order.status) ? 'consumed' : 'confirmed';
      if (status === 'active' || status === 'confirmed') reserved.set(key, (reserved.get(key) ?? 0) + item.quantity);
      if (status === 'consumed') consumed.set(key, (consumed.get(key) ?? 0) + item.quantity);

      const expiresAt = status === 'active'
        ? new Date(Date.now() + 30 * 60 * 1000)
        : new Date(order.createdAt.getTime() + 30 * 60 * 1000);
      await InventoryReservation.findOneAndUpdate(
        { order: order._id, orderItemIndex: index, warehouse: warehouse._id, product: item.product, variant },
        { $set: {
          order: order._id, orderItemIndex: index, warehouse: warehouse._id, product: item.product,
          variant, quantity: item.quantity, status, expiresAt,
          confirmedAt: status === 'confirmed' ? order.createdAt : null,
          releasedAt: status === 'released' ? order.updatedAt : null,
          consumedAt: status === 'consumed' ? order.updatedAt : null,
        } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );

      const movementType = status === 'consumed' ? 'sale'
        : status === 'released' ? 'reservation_release' : 'reservation';
      const movementKey = 'seed:order:' + order._id + ':item:' + index;
      await InventoryMovement.findOneAndUpdate(
        { idempotencyKey: movementKey },
        { $set: {
          warehouse: warehouse._id, product: item.product, variant, type: movementType,
          quantity: item.quantity, balanceBefore: 100, balanceAfter: status === 'consumed' ? 100 - item.quantity : 100,
          referenceType: 'order', referenceId: order._id, idempotencyKey: movementKey,
          note: 'گردش موجودی آزمایشی سفارش ' + order.orderNumber,
        } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      shipmentItems.push({ orderItemIndex: index, product: item.product, variant, quantity: item.quantity });
    }
    await order.save({ timestamps: false });
    const shipmentStatus = order.status === 'delivered' ? 'delivered'
      : order.status === 'shipped' ? 'shipped'
      : order.status === 'cancelled' ? 'cancelled' : 'pending';
    await Shipment.findOneAndUpdate(
      { order: order._id, warehouse: warehouse._id },
      { $set: {
        shipmentNumber: 'DEMO-SHP-' + order.orderNumber.slice(-4),
        order: order._id, warehouse: warehouse._id, items: shipmentItems,
        status: shipmentStatus,
        shippedAt: ['shipped', 'delivered'].includes(shipmentStatus) ? order.updatedAt : null,
        deliveredAt: shipmentStatus === 'delivered' ? order.updatedAt : null,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  // One sample transfer between the two warehouses, with paired immutable ledger entries.
  const sampleProduct = products[0];
  const sampleVariant = sampleProduct.hasVariants ? sampleProduct.variants[0]._id : null;
  const transfer = await InventoryTransfer.findOneAndUpdate(
    { transferNumber: 'DEMO-TRF-0001' },
    { $setOnInsert: {
      transferNumber: 'DEMO-TRF-0001', fromWarehouse: warehouseOne._id, toWarehouse: warehouseTwo._id,
      items: [{ product: sampleProduct._id, variant: sampleVariant, quantity: 5 }],
      note: 'انتقال آزمایشی برای بررسی گردش بین انبارها',
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  for (const [index, movement] of [
    { warehouse: warehouseOne._id, type: 'transfer_out', balanceBefore: 100, balanceAfter: 95, relatedWarehouse: warehouseTwo._id },
    { warehouse: warehouseTwo._id, type: 'transfer_in', balanceBefore: 100, balanceAfter: 105, relatedWarehouse: warehouseOne._id },
  ].entries()) {
    await InventoryMovement.findOneAndUpdate(
      { idempotencyKey: 'seed:transfer:' + transfer._id + ':' + index },
      { $set: {
        ...movement, product: sampleProduct._id, variant: sampleVariant, quantity: 5,
        referenceType: 'transfer', referenceId: transfer._id,
        idempotencyKey: 'seed:transfer:' + transfer._id + ':' + index,
        note: 'انتقال آزمایشی بین انبارها',
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  for (const product of products) {
    const variants = product.hasVariants ? product.variants.map((variant) => variant._id) : [null];
    for (const variant of variants) {
      for (const warehouse of warehouses) {
        const key = warehouse._id + ':' + product._id + ':' + (variant ?? 'base');
        const transferDelta = product._id.equals(sampleProduct._id) &&
          String(variant ?? '') === String(sampleVariant ?? '')
          ? (warehouse._id.equals(warehouseOne._id) ? -5 : 5) : 0;
        await InventoryBalance.updateOne(
          { warehouse: warehouse._id, product: product._id, variant },
          { $set: {
            quantity: Math.max(0, 100 + transferDelta - (consumed.get(key) ?? 0)),
            reserved: reserved.get(key) ?? 0,
          } },
        );
      }
    }
  }

  console.log('Warehouses: 2 | Inventory balances, reservations, movements, shipments and transfer seeded');
}


async function seedPaymentsAndFinance() {
  const methodRows = [
    {
      code: 'demo-bank-transfer', name: 'کارت‌به‌کارت آزمایشی', type: 'bank_transfer',
      description: 'اطلاعات این روش صرفاً نمایشی است و برای پرداخت واقعی استفاده نشود.',
      bankTransfer: { bankName: 'بانک آزمایشی', accountHolder: 'فروشگاه نمونه', cardNumber: '0000000000000000', iban: 'IR000000000000000000000000' },
      isActive: true, sortOrder: 1,
    },
    {
      code: 'demo-cod', name: 'پرداخت در محل آزمایشی', type: 'cod',
      description: 'روش نمایشی برای تست چرخه ارسال و تحویل.',
      cod: { instructions: 'پرداخت در محل - داده آزمایشی', maxOrderAmount: null },
      isActive: true, sortOrder: 2,
    },
    {
      code: 'demo-online', name: 'درگاه آنلاین آزمایشی', type: 'online',
      description: 'درگاه واقعی متصل نیست؛ این روش غیرفعال است.',
      online: { providerCode: 'not-configured' },
      isActive: false, sortOrder: 3,
    },
    {
      code: 'demo-usdt', name: 'پرداخت رمزارزی آزمایشی', type: 'crypto',
      description: 'کیف پول واقعی تنظیم نشده است؛ این روش غیرفعال است.',
      crypto: { asset: 'USDT', network: 'TRC20', walletAddress: 'DEMO_NOT_CONFIGURED' },
      isActive: false, sortOrder: 4,
    },
    {
      code: 'demo-other', name: 'روش پرداخت متفرقه آزمایشی', type: 'other',
      description: 'برای تست پرداخت‌های خارج از روش‌های استاندارد؛ تأیید دستی مدیر لازم است.',
      isActive: true, sortOrder: 5,
    },
  ];
  const methods = {};
  for (const row of methodRows) {
    methods[row.type] = await PaymentMethod.findOneAndUpdate(
      { code: row.code },
      { $set: row },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  const accountRows = [
    { name: 'حساب بانکی آزمایشی', type: 'bank', currency: 'TOMAN', bankName: 'بانک آزمایشی', accountHolder: 'فروشگاه نمونه' },
    { name: 'صندوق نقدی آزمایشی', type: 'cash', currency: 'TOMAN' },
    { name: 'کیف پول آزمایشی USDT', type: 'crypto_wallet', currency: 'USDT', network: 'TRC20', walletAddress: 'DEMO_NOT_CONFIGURED' },
  ];
  const accounts = {};
  for (const row of accountRows) {
    accounts[row.currency + ':' + row.type] = await FinancialAccount.findOneAndUpdate(
      { name: row.name, currency: row.currency },
      { $set: { ...row, isActive: true }, $setOnInsert: { openingBalance: '0' } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  const orders = await Order.find({ orderNumber: { $regex: /^DEMO-2026/ } }).sort({ orderNumber: 1 });
  for (const [index, order] of orders.entries()) {
    const methodType = order.payment.status === 'paid'
      ? (index % 4 === 0 ? 'other' : order.status === 'delivered' && index % 2 === 0 ? 'cod' : 'bank_transfer')
      : order.payment.status === 'pending'
        ? (index % 3 === 0 ? 'other' : index % 2 === 0 ? 'bank_transfer' : 'online')
        : 'bank_transfer';
    const method = methods[methodType];
    const attemptStatus = order.payment.status === 'paid' ? 'paid'
      : order.payment.status === 'cancelled' ? 'rejected'
      : methodType === 'other' ? 'processing' : 'pending';
    await PaymentAttempt.findOneAndUpdate(
      { order: order._id, method: method._id },
      { $set: {
        order: order._id, method: method._id,
        methodSnapshot: {
          name: method.name, code: method.code, type: method.type,
          config: method.bankTransfer ?? method.cod ?? method.online ?? method.crypto ?? {},
        },
        amount: mongoose.Types.Decimal128.fromString(String(order.total)),
        currency: order.currency, status: attemptStatus,
        gatewayTransactionId: attemptStatus === 'paid' && methodType === 'online' ? 'DEMO-GATEWAY-' + index : '',
        trackingCode: attemptStatus === 'paid' && methodType === 'bank_transfer' ? 'DEMO-TRACK-' + index : '',
        submittedAt: ['pending', 'processing'].includes(attemptStatus) ? order.createdAt : null,
        verifiedAt: attemptStatus === 'paid' ? order.createdAt : null,
        paidAt: attemptStatus === 'paid' ? order.createdAt : null,
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    if (attemptStatus === 'paid') {
      const account = methodType === 'cod' ? accounts['TOMAN:cash'] : accounts['TOMAN:bank'];
      const key = 'seed:income:' + order._id;
      await FinancialTransaction.findOneAndUpdate(
        { idempotencyKey: key },
        { $set: {
          account: account._id, type: 'income',
          amount: mongoose.Types.Decimal128.fromString(String(order.total)),
          currency: 'TOMAN', status: 'confirmed', category: 'فروش آزمایشی',
          referenceType: 'order', referenceId: order._id, idempotencyKey: key,
          note: 'دریافت آزمایشی سفارش ' + order.orderNumber,
          occurredAt: order.createdAt, confirmedAt: order.createdAt,
        } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }
  }

  const expenseKey = 'seed:expense:operations';
  await FinancialTransaction.findOneAndUpdate(
    { idempotencyKey: expenseKey },
    { $set: {
      account: accounts['TOMAN:bank']._id, type: 'expense',
      amount: mongoose.Types.Decimal128.fromString('1250000'),
      currency: 'TOMAN', status: 'confirmed', category: 'هزینه عملیاتی',
      referenceType: 'manual', idempotencyKey: expenseKey,
      note: 'هزینه عملیاتی آزمایشی', occurredAt: new Date(), confirmedAt: new Date(),
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  console.log('Payment methods: 5 | Financial accounts: 3 | Payment attempts and finance records seeded');
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing. Check .env.local first.');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to:', mongoose.connection.name);

  const categoryIds = await seedCategories();
  const { brands, attributes } = await seedBrandsAndAttributes();
  const products = await seedProducts(categoryIds, brands, attributes);
  const users = await seedUsers();
  const addresses = await seedAddresses(users);
  await seedOrders(users, addresses, products);
  await seedCarts(users, products);
  await seedInventoryOperations(products);
  await seedPaymentsAndFinance();

  const counts = await Promise.all([
    Category.countDocuments(), Product.countDocuments(), User.countDocuments(),
    Address.countDocuments(), Order.countDocuments(), Cart.countDocuments(),
    Brand.countDocuments(), Attribute.countDocuments(), Warehouse.countDocuments(),
    InventoryBalance.countDocuments(), InventoryReservation.countDocuments(), InventoryMovement.countDocuments(),
    InventoryTransfer.countDocuments(), Shipment.countDocuments(), PaymentMethod.countDocuments(),
    PaymentAttempt.countDocuments(), FinancialAccount.countDocuments(), FinancialTransaction.countDocuments(),
  ]);
  console.log('\nDatabase totals:');
  console.log({
    categories: counts[0], products: counts[1], users: counts[2], addresses: counts[3], orders: counts[4], carts: counts[5],
    brands: counts[6], attributes: counts[7], warehouses: counts[8], inventoryBalances: counts[9],
    reservations: counts[10], inventoryMovements: counts[11], transfers: counts[12], shipments: counts[13],
    paymentMethods: counts[14], paymentAttempts: counts[15], financialAccounts: counts[16], financialTransactions: counts[17],
  });
  console.log('\nDemo customer login password:', DEMO_PASSWORD);
  console.log('Demo usernames:', userRows.map(([username]) => username).join(', '));
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
