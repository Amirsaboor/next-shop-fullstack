import { AppError } from '@/lib/errors/app-error';
import Brand from '@/modules/brands/models/brand.model';
import Category from '@/modules/categories/models/category.model';
import StaticPage from '@/modules/pages/models/static-page.model';

import Menu from '../models/menu.model';
import type { MenuItemInput, SaveMenuInput } from '@/lib/validations/menu.schema';

type CategoryDestination = {
  _id: unknown;
  slug: string;
  parent: unknown;
};

type BrandDestination = {
  _id: unknown;
  slug: string;
};

type PageDestination = {
  _id: unknown;
  slug: string;
};

function collectTargetIds(items: MenuItemInput[], targetType: MenuItemInput['targetType'], result: string[] = []) {
  for (const item of items) {
    if (item.targetType === targetType && item.targetId) result.push(String(item.targetId));
    collectTargetIds(item.children ?? [], targetType, result);
  }
  return result;
}

function createCategoryPathMap(categories: CategoryDestination[]) {
  const categoryMap = new Map(categories.map((category) => [String(category._id), category]));
  const pathMap = new Map<string, string>();

  function getPath(category: CategoryDestination, visited = new Set<string>()): string {
    const id = String(category._id);
    if (visited.has(id)) return category.slug;

    visited.add(id);
    const parentId = category.parent ? String(category.parent) : '';
    const parent = parentId ? categoryMap.get(parentId) : undefined;

    return parent ? getPath(parent, visited) + '/' + category.slug : category.slug;
  }

  for (const category of categories) {
    pathMap.set(String(category._id), getPath(category));
  }

  return pathMap;
}

async function resolveMenuItems(items: MenuItemInput[], keepInvalid = false): Promise<MenuItemInput[]> {
  const categoryIds = collectTargetIds(items, 'category');
  const brandIds = collectTargetIds(items, 'brand');
  const pageIds = collectTargetIds(items, 'page');

  const [categories, brands, pages] = await Promise.all([
    categoryIds.length
      ? Category.find({ isActive: true }).select('_id slug parent').lean()
      : [],
    brandIds.length
      ? Brand.find({ _id: { $in: brandIds }, isActive: true }).select('_id slug').lean()
      : [],
    pageIds.length
      ? StaticPage.find({ _id: { $in: pageIds }, status: 'published' }).select('_id slug').lean()
      : [],
  ]);

  const categoryPathMap = createCategoryPathMap(categories as unknown as CategoryDestination[]);
  const brandMap = new Map((brands as unknown as BrandDestination[]).map((item) => [String(item._id), item.slug]));
  const pageMap = new Map((pages as unknown as PageDestination[]).map((item) => [String(item._id), item.slug]));

  function resolve(itemsToResolve: MenuItemInput[]): MenuItemInput[] {
    return itemsToResolve.flatMap((item) => {
      let href = item.href;

      if (item.targetType === 'category') {
        const path = item.targetId ? categoryPathMap.get(String(item.targetId)) : undefined;
        href = path ? '/categories/' + path : '';
      } else if (item.targetType === 'brand') {
        const slug = item.targetId ? brandMap.get(String(item.targetId)) : undefined;
        href = slug ? '/brands/' + slug : '';
      } else if (item.targetType === 'page') {
        const slug = item.targetId ? pageMap.get(String(item.targetId)) : undefined;
        href = slug ? '/pages/' + slug : '';
      }

      if (!href && !keepInvalid) return [];
      return [{ ...item, href, children: resolve(item.children ?? []) }];
    });
  }

  return resolve(items);
}

function stripResolvedHrefs(items: MenuItemInput[]): MenuItemInput[] {
  return items.map((item) => ({
    ...item,
    href: item.targetType === 'custom' ? item.href : '',
    children: stripResolvedHrefs(item.children ?? []),
  }));
}

export async function getAdminMenus() {
  const menus = await Menu.find({ location: { $in: ['header', 'footer'] } }).lean();
  const header = (menus.find((menu) => menu.location === 'header')?.items ?? []) as MenuItemInput[];
  const footer = (menus.find((menu) => menu.location === 'footer')?.items ?? []) as MenuItemInput[];

  const [resolvedHeader, resolvedFooter] = await Promise.all([
    resolveMenuItems(header, true),
    resolveMenuItems(footer, true),
  ]);

  return { header: resolvedHeader, footer: resolvedFooter };
}

export async function saveMenu(input: SaveMenuInput) {
  const resolvedItems = await resolveMenuItems(input.items, true);
  const invalidDestination = findInvalidDestination(input.items, resolvedItems);

  if (invalidDestination) {
    throw new AppError('یکی از مقصدهای انتخاب‌شده حذف شده یا غیرفعال است؛ لطفاً دوباره انتخابش کنید', 400);
  }

  const menu = await Menu.findOneAndUpdate(
    { location: input.location },
    { $set: { items: stripResolvedHrefs(input.items) } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  return menu;
}

function findInvalidDestination(original: MenuItemInput[], resolved: MenuItemInput[]): boolean {
  if (original.length !== resolved.length) return true;
  return original.some((item, index) =>
    (item.targetType !== 'custom' && !resolved[index]?.href) ||
    findInvalidDestination(item.children ?? [], resolved[index]?.children ?? []),
  );
}

function getActiveItems(items: MenuItemInput[]): MenuItemInput[] {
  return items
    .filter((item) => item.isActive)
    .map((item) => ({ ...item, children: getActiveItems(item.children ?? []) }));
}

export async function getPublicMenus() {
  const menus = await Menu.find({ location: { $in: ['header', 'footer'] } }).lean();
  const header = (menus.find((menu) => menu.location === 'header')?.items ?? []) as MenuItemInput[];
  const footer = (menus.find((menu) => menu.location === 'footer')?.items ?? []) as MenuItemInput[];

  const [resolvedHeader, resolvedFooter] = await Promise.all([
    resolveMenuItems(getActiveItems(header)),
    resolveMenuItems(getActiveItems(footer)),
  ]);

  return { header: resolvedHeader, footer: resolvedFooter };
}
