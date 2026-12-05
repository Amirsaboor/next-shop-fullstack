import { z } from 'zod';

const menuItemSchema: z.ZodType<{
  _id?: string;
  label: string;
  href: string;
  target: '_self' | '_blank';
  isActive: boolean;
  children: MenuItemInput[];
}> = z.lazy(() =>
  z.object({
    _id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    label: z.string().trim().min(1, 'عنوان آیتم الزامی است').max(80),
    href: z.string().trim().min(1, 'آدرس آیتم الزامی است').max(500)
      .refine((value) => (value.startsWith('/') && !value.startsWith('//')) || /^https?:\/\//i.test(value), 'آدرس باید داخلی یا با http/https باشد'),
    target: z.enum(['_self', '_blank']).default('_self'),
    isActive: z.boolean().default(true),
    children: z.array(menuItemSchema).max(30).default([]),
  }).strict(),
);

type MenuItemInput = {
  _id?: string;
  label: string;
  href: string;
  target: '_self' | '_blank';
  isActive: boolean;
  children: MenuItemInput[];
};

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

export type MenuItemInput = z.infer<typeof menuItemSchema>;
export type SaveMenuInput = z.infer<typeof saveMenuSchema>;
