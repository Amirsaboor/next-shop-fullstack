import mongoose from 'mongoose';

import { AppError } from '@/lib/errors/app-error';
import type { CreateStaticPageInput, UpdateStaticPageInput } from '@/lib/validations/static-page.schema';

import StaticPage from '../models/static-page.model';

function validatePageId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError('شناسه صفحه معتبر نیست', 400);
  }
}

export async function getStaticPages(filters: {
  status?: 'draft' | 'published';
  search?: string;
}) {
  const query = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search
      ? { title: { $regex: filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }
      : {}),
  };

  return StaticPage.find(query).sort({ updatedAt: -1 }).lean();
}

export async function getStaticPageById(id: string) {
  validatePageId(id);
  const page = await StaticPage.findById(id).lean();

  if (!page) throw new AppError('صفحه پیدا نشد', 404);
  return page;
}

export async function createStaticPage(input: CreateStaticPageInput) {
  const page = await StaticPage.create({
    ...input,
    slug: input.slug.toLowerCase(),
    publishedAt: input.status === 'published' ? new Date() : null,
  });

  return page.toObject();
}

export async function updateStaticPage(id: string, input: UpdateStaticPageInput) {
  validatePageId(id);

  const existingPage = await StaticPage.findById(id).select('status').lean();
  if (!existingPage) throw new AppError('صفحه پیدا نشد', 404);

  const updateData = {
    ...input,
    ...(input.slug ? { slug: input.slug.toLowerCase() } : {}),
    ...(input.status === 'published' && existingPage.status !== 'published'
      ? { publishedAt: new Date() }
      : {}),
    ...(input.status === 'draft' ? { publishedAt: null } : {}),
  };

  const page = await StaticPage.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true, runValidators: true },
  ).lean();

  if (!page) throw new AppError('صفحه پیدا نشد', 404);
  return page;
}

export async function deleteStaticPage(id: string) {
  validatePageId(id);
  const page = await StaticPage.findByIdAndDelete(id).select('_id').lean();

  if (!page) throw new AppError('صفحه پیدا نشد', 404);
  return { id: String(page._id) };
}

export async function getPublishedStaticPageBySlug(slug: string) {
  const page = await StaticPage.findOne({
    slug: slug.toLowerCase(),
    status: 'published',
  }).lean();

  if (!page) {
    throw new AppError('صفحه پیدا نشد', 404);
  }

  return page;
}
