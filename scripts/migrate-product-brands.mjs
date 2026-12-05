import mongoose from 'mongoose';
import Brand from '../src/modules/brands/models/brand.model.ts';
import Product from '../src/modules/products/models/product.model.ts';
import Menu from '../src/modules/menus/models/menu.model.ts';

const persianToLatin = {
  'آ': 'a', 'ا': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z',
  'ر': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
  'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f',
  'ق': 'gh', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'و': 'v', 'ه': 'h', 'ی': 'y', 'ء': '', 'ئ': 'y', 'ؤ': 'v',
};

function createBrandSlug(name) {
  const transliterated = [...name.trim().toLowerCase()]
    .map((character) => persianToLatin[character] ?? character)
    .join('');

  return transliterated
    .normalize('NFKD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function updateBrandMenuLinks(items, slugMap) {
  return items.map((item) => {
    const oldPrefix = '/brands/';
    let href = item.href;

    if (typeof href === 'string' && href.startsWith(oldPrefix)) {
      const oldSlug = href.slice(oldPrefix.length).split(/[?#]/)[0];
      const newSlug = slugMap.get(oldSlug);
      if (newSlug) href = oldPrefix + newSlug + href.slice(oldPrefix.length + oldSlug.length);
    }

    return {
      ...item,
      href,
      children: updateBrandMenuLinks(Array.isArray(item.children) ? item.children : [], slugMap),
    };
  });
}

async function migrateBrands() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not defined in .env.local');
  await mongoose.connect(uri);

  try {
    const names = await Product.distinct('brand', { brand: { $type: 'string', $ne: '' } });
    let linkedProducts = 0;

    for (const rawName of names) {
      const name = String(rawName).trim();
      if (!name) continue;
      const baseSlug = createBrandSlug(name);
      const brand = await Brand.findOneAndUpdate(
        { name },
        {
          $setOnInsert: {
            name,
            slug: baseSlug || 'brand',
            isActive: true,
            sortOrder: 0,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );

      const result = await Product.updateMany(
        { brand: name, $or: [{ brandId: { $exists: false } }, { brandId: null }] },
        { $set: { brandId: brand._id } },
      );
      linkedProducts += result.modifiedCount;
    }

    const brands = await Brand.find().sort({ name: 1, _id: 1 }).select('_id name slug').lean();
    const usedSlugs = new Set();
    const slugChanges = brands.map((brand) => {
      const baseSlug = createBrandSlug(brand.name) || 'brand';
      let slug = baseSlug;
      let suffix = 2;

      while (usedSlugs.has(slug)) {
        slug = baseSlug + '-' + suffix;
        suffix += 1;
      }

      usedSlugs.add(slug);
      return { id: String(brand._id), name: brand.name, oldSlug: brand.slug, newSlug: slug };
    });

    // Free the unique slug index before assigning normalized values (also handles swaps).
    if (slugChanges.length > 0) {
      await Brand.bulkWrite(
        slugChanges.map((item) => ({
          updateOne: {
            filter: { _id: item.id },
            update: { $set: { slug: 'brand-temp-' + item.id } },
          },
        })),
      );

      await Brand.bulkWrite(
        slugChanges.map((item) => ({
          updateOne: {
            filter: { _id: item.id },
            update: { $set: { slug: item.newSlug } },
          },
        })),
      );
    }

    const slugMap = new Map(
      slugChanges
        .filter((item) => item.oldSlug !== item.newSlug)
        .map((item) => [item.oldSlug, item.newSlug]),
    );

    if (slugMap.size > 0) {
      const menus = await Menu.find();
      for (const menu of menus) {
        menu.items = updateBrandMenuLinks(menu.items, slugMap);
        await menu.save();
      }
    }

    console.log('Brand migration completed:', {
      brands: slugChanges.length,
      updatedMenuLinks: slugMap.size,
      linkedProducts,
      slugChanges: slugChanges.filter((item) => item.oldSlug !== item.newSlug),
      unchangedSlugs: slugChanges.filter((item) => item.oldSlug === item.newSlug).length,
    });
  } finally {
    await mongoose.disconnect();
  }
}

migrateBrands().catch((error) => {
  console.error('Brand migration failed:', error);
  process.exitCode = 1;
});
