import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { connectToDatabase } from '@/lib/db/connect';
import { AppError } from '@/lib/errors/app-error';
import { getPublishedStaticPageBySlug } from '@/modules/pages/services/static-page.service';
import StaticPageContent from '@/modules/pages/components/static-page-content';

type PageProps = {
  params: Promise<{ slug: string }>;
};

const getPage = cache(async (slug: string) => {
  if (!/^[a-zA-Z0-9-]{2,160}$/.test(slug)) return null;

  await connection();
  await connectToDatabase();

  try {
    return await getPublishedStaticPageBySlug(slug);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug);

  if (!page) return { title: 'صفحه پیدا نشد' };

  return {
    title: page.title,
    description: page.seoDescription || undefined,
  };
}

export default async function StaticPageRoute({ params }: PageProps) {
  const { slug } = await params;
  const page = await getPage(slug);

  if (!page) notFound();

  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f6f2] px-4 py-10 dark:bg-[#111416] sm:px-6 sm:py-16">
      <article className="mx-auto w-full max-w-4xl rounded-2xl border border-[#e7e2d9] bg-white px-5 py-8 shadow-sm dark:border-white/10 dark:bg-[#1b2021] sm:px-10 sm:py-12">
        <header className="mb-8 border-b border-[#eeeae2] pb-6 dark:border-white/10">
          <h1 className="text-2xl font-black text-[#202326] dark:text-white sm:text-3xl">{page.title}</h1>
        </header>
        <StaticPageContent content={page.content} />
      </article>
    </main>
  );
}
