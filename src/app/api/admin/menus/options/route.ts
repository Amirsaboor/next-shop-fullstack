import { connection, NextResponse } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import Brand from '@/modules/brands/models/brand.model';
import { getActiveCategories } from '@/modules/categories/services/category.service';
import StaticPage from '@/modules/pages/models/static-page.model';

type CategoryOption = {
  _id: { toString(): string };
  name: string;
  slug: string;
  parent: unknown;
};

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');

  try {
    await requireAdmin();
    await connectToDatabase();

    if (type === 'category') {
      const categories = await getActiveCategories() as CategoryOption[];
      const categoryById = new Map(categories.map((category) => [category._id.toString(), category]));

      function getPath(category: CategoryOption, visited = new Set<string>()): string {
        const id = category._id.toString();
        if (visited.has(id)) return category.slug;
        visited.add(id);

        const parentId = category.parent ? String(category.parent) : '';
        const parent = parentId ? categoryById.get(parentId) : undefined;
        return parent ? getPath(parent, visited) + '/' + category.slug : category.slug;
      }

      const data = categories.map((category) => ({
        id: category._id.toString(),
        label: getLabel(category),
        href: '/categories/' + getPath(category),
      }));

      function getLabel(category: CategoryOption, visited = new Set<string>()): string {
        const id = category._id.toString();
        if (visited.has(id)) return category.name;
        visited.add(id);

        const parentId = category.parent ? String(category.parent) : '';
        const parent = parentId ? categoryById.get(parentId) : undefined;
        return parent ? getLabel(parent, visited) + ' / ' + category.name : category.name;
      }

      return NextResponse.json({ success: true, data });
    }

    if (type === 'brand') {
      const brands = await Brand.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).select('name slug').lean();
      const data = brands.map((brand) => ({
        id: String(brand._id),
        label: brand.name,
        href: '/brands/' + brand.slug,
      }));

      return NextResponse.json({ success: true, data });
    }

    if (type === 'page') {
      const pages = await StaticPage.find({ status: 'published' }).sort({ title: 1 }).select('title slug').lean();
      const data = pages.map((page) => ({
        id: String(page._id),
        label: page.title,
        href: '/pages/' + page.slug,
      }));

      return NextResponse.json({ success: true, data });
    }

    return NextResponse.json({ success: false, message: 'نوع مقصد معتبر نیست' }, { status: 400 });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/menus/options error:', 'خطا در دریافت مقصدهای منو');
  }
}
