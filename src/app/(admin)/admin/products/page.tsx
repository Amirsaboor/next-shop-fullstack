import ProductsManager from '@/modules/products/components/products-manager';

type ProductsPageProps = {
  searchParams: Promise<{ brand?: string | string[] }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const brandId = Array.isArray(params.brand) ? params.brand[0] : params.brand;

  return <ProductsManager initialBrandId={brandId} />;
}
