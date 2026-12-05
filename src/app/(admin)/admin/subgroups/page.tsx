import CategoryManager from '@/modules/categories/components/category-manager';

type SubgroupsPageProps = {
  searchParams: Promise<{ parent?: string | string[] }>;
};

export default async function SubgroupsPage({ searchParams }: SubgroupsPageProps) {
  const params = await searchParams;
  const parentId = Array.isArray(params.parent) ? params.parent[0] : params.parent;

  return <CategoryManager viewMode="levels" initialParentId={parentId ?? null} />;
}
