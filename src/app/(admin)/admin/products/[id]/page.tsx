'use client';

import AppIcon from '@/components/ui/AppIcon';
import ProductsManager from '@/modules/products/components/products-manager';
import ProductDetailsContent, { type ProductDetailsData } from '@/modules/products/components/product-details-content';
import ProductInventoryManager from '@/modules/products/components/product-inventory-manager';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type Product = ProductDetailsData;
const panel = 'rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]';

export default function ProductDetailsPage() {
  const params = useParams<{ id: string }>();
  const request = useRequestClient();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    let current = true;
    request<Product>({ url: '/api/admin/products/' + params.id, errorTitle: 'دریافت جزئیات محصول' })
      .then((result) => { if (current) setProduct(result?.data ?? null); })
      .catch((reason) => { if (current) setError(reason instanceof Error ? reason.message : 'دریافت محصول ناموفق بود'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [params.id, request, refreshKey]);

  if (editing) {
    return <ProductsManager
      editorOnly
      editorProductId={params.id}
      onEditorCancel={() => setEditing(false)}
      onProductSaved={() => {
        setEditing(false);
        setLoading(true);
        setError('');
        setRefreshKey((current) => current + 1);
      }}
    />;
  }

  if (loading) return <div dir="rtl" className="space-y-4"><div className="h-10 w-48 animate-pulse rounded-lg bg-[#eceef1] dark:bg-white/[0.06]"/><div className="h-72 animate-pulse rounded-2xl bg-[#eceef1] dark:bg-white/[0.06]"/></div>;
  if (error || !product) return <div dir="rtl" className={panel}><p className="text-sm font-bold text-rose-600">{error || 'محصول پیدا نشد.'}</p><Link href="/admin/products" className="mt-4 inline-flex text-xs font-bold text-[#ff5a1f]">بازگشت به محصولات</Link></div>;

  return <div dir="rtl" className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="mb-2 flex items-center gap-2 text-[10px] text-[#9299a3]"><Link href="/admin" className="hover:text-[#ff5a1f]">داشبورد</Link><span>/</span><Link href="/admin/products" className="hover:text-[#ff5a1f]">محصولات</Link><span>/</span><span className="text-[#ff5a1f]">جزئیات محصول</span></div><h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">اطلاعات محصول</h1><p className="mt-1 text-xs text-[#9299a3]">نمای کامل و تفکیک‌شده اطلاعات ثبت‌شده محصول</p></div><div className="flex gap-2"><Link href="/admin/products" className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e7e9ed] px-4 text-xs dark:border-white/10"><AppIcon name="chevron" size={14}/>بازگشت به فهرست</Link><button type="button" onClick={() => setEditing(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-xs font-bold text-white"><AppIcon name="edit" size={14}/>ویرایش محصول</button></div></header>

    <ProductDetailsContent product={product} />
    <ProductInventoryManager
      key={refreshKey}
      productId={product._id}
      hasVariants={product.hasVariants}
      variants={product.variants ?? []}
      onInventoryChanged={() => setRefreshKey((current) => current + 1)}
    />
  </div>;
}
