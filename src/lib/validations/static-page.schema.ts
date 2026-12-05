import { z } from 'zod';

const pageContentSchema = z.object({
  type: z.literal('doc'),
  attrs: z.record(z.string(), z.unknown()).optional(),
  content: z.array(z.unknown()),
}).strict();

const pageFields = {
  title: z.string().trim().min(2, 'عنوان صفحه الزامی است').max(150),
  slug: z.string().trim().min(2, 'نامک صفحه الزامی است').max(160)
    .regex(/^[a-zA-Z0-9-]+$/, 'نامک فقط می‌تواند شامل حروف انگلیسی، عدد و خط تیره باشد'),
  seoDescription: z.string().trim().max(320).optional(),
  content: pageContentSchema,
  status: z.enum(['draft', 'published']).optional(),
};

export const createStaticPageSchema = z.object({
  ...pageFields,
  status: z.enum(['draft', 'published']).default('draft'),
}).strict();

export const updateStaticPageSchema = z.object(pageFields).partial().strict()
  .refine((value) => Object.keys(value).length > 0, 'حداقل یک فیلد برای ویرایش ارسال کنید');

export type CreateStaticPageInput = z.infer<typeof createStaticPageSchema>;
export type UpdateStaticPageInput = z.infer<typeof updateStaticPageSchema>;
