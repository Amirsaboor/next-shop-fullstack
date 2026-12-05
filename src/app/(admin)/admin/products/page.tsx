import ProductsManager from '@/modules/products/components/products-manager';

type ProductsPageProps = {
  searchParams: Promise<{ brand?: string | string[]; category?: string | string[] }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const brandId = Array.isArray(params.brand) ? params.brand[0] : params.brand;
  const categoryId = Array.isArray(params.category) ? params.category[0] : params.category;

  return <ProductsManager initialBrandId={brandId} initialCategoryId={categoryId} />;
}
