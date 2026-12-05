import { z } from 'zod';

export type MenuTargetType = 'category' | 'brand' | 'page' | 'custom';

export type MenuItemInput = {
  _id?: string;
  label: string;
  targetType: MenuTargetType;
  targetId?: string;
  href: string;
  target: '_self' | '_blank';
  isActive: boolean;
  children: MenuItemInput[];
};

const menuItemSchema: z.ZodType<MenuItemInput> = z.lazy(() =>
  z.object({
    _id: z.string().regex(/^[a-f\\d]{24}$/i).optional(),
    label: z.string().trim().min(1, 'عنوان آیتم الزامی است').max(80),
    targetType: z.enum(['category', 'brand', 'page', 'custom']).default('custom'),
    targetId: z.string().regex(/^[a-f\\d]{24}$/i, 'مقصد انتخاب‌شده معتبر نیست').optional(),
    href: z.string().trim().max(500).default(''),
    target: z.enum(['_self', '_blank']).default('_self'),
    isActive: z.boolean().default(true),
    children: z.array(menuItemSchema).max(30).default([]),
  }).strict().superRefine((item, context) => {
    if (item.targetType === 'custom') {
      if (!item.href) {
        context.addIssue({ code: 'custom', path: ['href'], message: 'آدرس لینک سفارشی الزامی است' });
      } else if (!((item.href.startsWith('/') && !item.href.startsWith('//')) || item.href.startsWith('http://') || item.href.startsWith('https://'))) {
        context.addIssue({ code: 'custom', path: ['href'], message: 'آدرس باید داخلی یا با http/https باشد' });
      }
    } else if (!item.targetId) {
      context.addIssue({ code: 'custom', path: ['targetId'], message: 'یک مقصد از فهرست انتخاب کنید' });
    }
  }),
);

export const saveMenuSchema = z.object({
  location: z.enum(['header', 'footer']),
  items: z.array(menuItemSchema).max(50),
}).strict().superRefine((menu, context) => {
  function checkDepth(items: MenuItemInput[], depth: number, path: (string | number)[]) {
    items.forEach((item, index) => {
      if (depth > 3) {
        context.addIssue({
          code: 'custom',
          path: ['items', ...path, index],
          message: 'حداکثر عمق زیرمنو سه سطح است',
        });
      }
      checkDepth(item.children, depth + 1, [...path, index, 'children']);
    });
  }

  checkDepth(menu.items, 1, []);
});

export type SaveMenuInput = z.infer<typeof saveMenuSchema>;
