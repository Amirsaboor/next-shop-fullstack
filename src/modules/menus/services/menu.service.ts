import Menu from '../models/menu.model';
import type { MenuItemInput, SaveMenuInput } from '@/lib/validations/menu.schema';

export async function getAdminMenus() {
  const menus = await Menu.find({ location: { $in: ['header', 'footer'] } }).lean();
  return {
    header: menus.find((menu) => menu.location === 'header')?.items ?? [],
    footer: menus.find((menu) => menu.location === 'footer')?.items ?? [],
  };
}

export async function saveMenu(input: SaveMenuInput) {
  const menu = await Menu.findOneAndUpdate(
    { location: input.location },
    { $set: { items: input.items } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  return menu;
}

function getActiveItems(items: MenuItemInput[]): MenuItemInput[] {
  return items
    .filter((item) => item.isActive)
    .map((item) => ({
      ...item,
      children: getActiveItems(item.children ?? []),
    }));
}

export async function getPublicMenus() {
  const menus = await Menu.find({ location: { $in: ['header', 'footer'] } }).lean();
  return {
    header: getActiveItems((menus.find((menu) => menu.location === 'header')?.items ?? []) as MenuItemInput[]),
    footer: getActiveItems((menus.find((menu) => menu.location === 'footer')?.items ?? []) as MenuItemInput[]),
  };
}
