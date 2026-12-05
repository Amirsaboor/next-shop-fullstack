import { Suspense } from 'react';
import ProductsManager, { type ProductsPageProps } from '@/modules/products/components/products-manager';

type ProductsRouteProps = {
  searchParams: Promise<{ brand?: string | string[]; category?: string | string[] }>;
};

async function ProductsPageContent({ searchParams }: ProductsRouteProps) {
  const params = await searchParams;
  const brandId = Array.isArray(params.brand) ? params.brand[0] : params.brand;
  const categoryId = Array.isArray(params.category) ? params.category[0] : params.category;

  return <ProductsManager initialBrandId={brandId} initialCategoryId={categoryId} />;
}

function ProductsPageFallback() {
  return (
    <div dir="rtl" className="space-y-5">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-[#e9ebef] dark:bg-white/10" />
      <div className="h-24 animate-pulse rounded-2xl bg-[#e9ebef] dark:bg-white/10" />
      <div className="h-72 animate-pulse rounded-2xl bg-[#e9ebef] dark:bg-white/10" />
    </div>
  );
}

export default function ProductsPage({ searchParams }: ProductsRouteProps) {
  return (
    <Suspense fallback={<ProductsPageFallback />}>
      <ProductsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
