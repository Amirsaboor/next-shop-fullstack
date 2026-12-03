'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Category = { _id: string; name: string; parent: string | null };
type Spec = { name: string; value: string };
type ImageItem = { url: string; alt?: string; isPrimary?: boolean };
type Variant = { _id?: string; name: string; sku: string; price: number; compareAtPrice?: number | null; stock: number; isActive: boolean; attributes?: Spec[] };
type Product = {
  _id: string; name: string; productCode: string; slug: string; description?: string; summary?: string;
  category: { _id: string; name: string; slug: string } | string; brand?: string; images: ImageItem[];
  specifications: Spec[]; price: number; compareAtPrice?: number | null; stock: number;
  hasVariants: boolean; variants: Variant[]; tags: string[]; isActive: boolean; isFeatured: boolean;
  sortOrder: number; createdAt: string;
};
type Pagination = { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean };
type Filters = { search: string; category: string; status: 'all' | 'active' | 'inactive'; sort: 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'name'; limit: string };
type FormValues = {
  name: string; productCode: string; slug: string; description: string; summary: string; category: string; brand: string;
  price: string; compareAtPrice: string; stock: string; hasVariants: boolean; isFeatured: boolean; isActive: boolean;
  sortOrder: string; images: ImageItem[]; specifications: Spec[]; variants: Variant[]; tags: string;
};
type Mode = 'view' | 'create' | 'edit' | null;

const initialFilters: Filters = { search: '', category: '', status: 'all', sort: 'newest', limit: '12' };
const emptyForm: FormValues = {
  name: '', productCode: '', slug: '', description: '', summary: '', category: '', brand: '', price: '',
  compareAtPrice: '', stock: '0', hasVariants: false, isFeatured: false, isActive: true, sortOrder: '0',
  images: [], specifications: [], variants: [], tags: '',
};
const nf = new Intl.NumberFormat('fa-IR');
const money = (value: number) => nf.format(value) + ' تومان';
const input = 'h-11 w-full rounded-xl border border-[#e7e9ed] bg-white px-3 text-[11px] text-[#343a43] outline-none transition placeholder:text-[#a0a6af] focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';
const field = 'block space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60';
const action = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[11px] font-bold transition disabled:opacity-50';

function stockOf(product: Product) {
  return product.hasVariants ? (product.variants ?? []).reduce((sum, item) => sum + (item.isActive ? item.stock : 0), 0) : product.stock;
}
function categoryOf(product: Product) {
  return typeof product.category === 'string' ? '—' : product.category?.name ?? '—';
}
function formFrom(product: Product): FormValues {
  return {
    name: product.name ?? '', productCode: product.productCode ?? '', slug: product.slug ?? '',
    description: product.description ?? '', summary: product.summary ?? '',
    category: typeof product.category === 'string' ? product.category : product.category?._id ?? '',
    brand: product.brand ?? '', price: String(product.price ?? ''), compareAtPrice: product.compareAtPrice == null ? '' : String(product.compareAtPrice),
    stock: String(product.stock ?? 0), hasVariants: product.hasVariants ?? false, isFeatured: product.isFeatured ?? false,
    isActive: product.isActive ?? true, sortOrder: String(product.sortOrder ?? 0), images: product.images ?? [],
    specifications: product.specifications ?? [], variants: product.variants ?? [], tags: (product.tags ?? []).join(', '),
  };
}
function payloadOf(form: FormValues, includeStatus = true) {
  return {
    name: form.name.trim(), productCode: form.productCode.trim(), slug: form.slug.trim(),
    description: form.description, summary: form.summary, category: form.category, brand: form.brand.trim(),
    price: Number(form.price), compareAtPrice: form.compareAtPrice.trim() ? Number(form.compareAtPrice) : null,
    stock: form.hasVariants ? undefined : Number(form.stock), hasVariants: form.hasVariants,
    variants: form.hasVariants ? form.variants.map(({ _id, ...item }) => ({ ...item, price: Number(item.price), stock: Number(item.stock), compareAtPrice: item.compareAtPrice ?? null })) : [],
    images: form.images.filter((item) => item.url.trim()),
    specifications: form.specifications.filter((item) => item.name.trim() && item.value.trim()),
    tags: form.tags.split(',').map((item) => item.trim()).filter(Boolean),
    isFeatured: form.isFeatured, ...(includeStatus ? { isActive: form.isActive } : {}), sortOrder: Number(form.sortOrder),
  };
}

export default function ProductsPage() {
  const request = useRequestClient();
  const requestId = useRef(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 12, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false });
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [applied, setApplied] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    let active = true;
    request<Category[]>({ url: '/api/admin/categories?status=all', errorTitle: 'دریافت دسته‌بندی‌ها' })
      .then((result) => { if (active) setCategories(result?.data ?? []); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, [request]);

  const loadProducts = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true); setError('');
    const params = new URLSearchParams({ page: String(page), limit: applied.limit, status: applied.status, sort: applied.sort });
    if (applied.search.trim()) params.set('search', applied.search.trim());
    if (applied.category) params.set('category', applied.category);
    try {
      const result = await request<Product[]>({ url: '/api/admin/products?' + params.toString(), errorTitle: 'دریافت محصولات' });
      if (id !== requestId.current) return;
      if (!result?.data) { setProducts([]); setError('اطلاعات محصولات دریافت نشد.'); return; }
      setProducts(result.data);
      if (result.pagination) setPagination(result.pagination as Pagination);
    } catch (reason) {
      if (id !== requestId.current) return;
      setProducts([]);
      setError(reason instanceof Error ? reason.message : 'در دریافت محصولات خطایی رخ داد.');
    } finally { if (id === requestId.current) setLoading(false); }
  }, [request, page, applied]);
  useEffect(() => { void loadProducts(); }, [loadProducts, reload]);

  function closeModal() {
    setMode(null); setSelected(null); setForm(emptyForm); setFormError('');
    setConfirmArchive(false); setArchiveError('');
  }
  useEffect(() => {
    if (!mode) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !formLoading && !archiveLoading) closeModal(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mode, formLoading, archiveLoading]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  async function openProduct(product: Product, nextMode: 'view' | 'edit') {
    setSelected(product); setForm(formFrom(product)); setMode(nextMode); setDetailsLoading(true); setFormError('');
    try {
      const result = await request<Product>({ url: '/api/admin/products/' + product._id, errorTitle: 'دریافت جزئیات محصول' });
      if (result?.data) { setSelected(result.data); setForm(formFrom(result.data)); }
    } catch { setFormError('دریافت جزئیات کامل محصول انجام نشد؛ اطلاعات فهرست نمایش داده می‌شود.'); }
    finally { setDetailsLoading(false); }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError('');
    if (!form.name.trim() || !form.productCode.trim() || !form.slug.trim() || !form.category || !form.price.trim()) {
      setFormError('نام، کد محصول، شناسه URL، دسته‌بندی و قیمت الزامی هستند.'); return;
    }
    if (form.hasVariants && form.variants.length === 0) { setFormError('برای محصول دارای تنوع، حداقل یک تنوع اضافه کنید.'); return; }
    if (!form.hasVariants && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0)) { setFormError('موجودی باید عدد صحیح و نامنفی باشد.'); return; }
    setFormLoading(true);
    try {
      const creating = mode === 'create';
      const result = await request<Product>({
        method: creating ? 'post' : 'patch',
        url: creating ? '/api/admin/products' : '/api/admin/products/' + selected?._id,
        data: payloadOf(form, !creating), errorTitle: creating ? 'افزودن محصول' : 'ویرایش محصول',
      });
      if (result?.data) { closeModal(); setReload((value) => value + 1); }
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'ثبت اطلاعات محصول ناموفق بود.'); }
    finally { setFormLoading(false); }
  }
  async function archive() {
    if (!selected) return;
    setArchiveLoading(true); setArchiveError('');
    try {
      await request({ method: 'delete', url: '/api/admin/products/' + selected._id, errorTitle: 'غیرفعال‌سازی محصول' });
      closeModal(); setReload((value) => value + 1);
    } catch (reason) { setArchiveError(reason instanceof Error ? reason.message : 'غیرفعال‌سازی انجام نشد.'); }
    finally { setArchiveLoading(false); }
  }

  const categoryOptions = categories.map((item) => {
    const parent = categories.find((candidate) => candidate._id === item.parent);
    return { ...item, label: parent ? parent.name + ' / ' + item.name : item.name };
  });
  const formMode = mode === 'create' || mode === 'edit';

  return <div className="space-y-6" dir="rtl">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3]"><Link href="/admin" className="hover:text-[#ff5a1f]">داشبورد</Link><span>/</span><span className="text-[#ff5a1f]">محصولات</span></div>
        <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">مدیریت محصولات</h1><p className="mt-2 text-xs text-[#8d949e]">فهرست محصولات، قیمت‌ها و وضعیت موجودی فروشگاه</p></div>
      <div className="flex gap-2 self-start"><button type="button" onClick={() => setReload((v) => v + 1)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e7e9ed] bg-white px-4 text-[11px] font-semibold text-[#626c79] hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"><AppIcon name="activity" size={14} /> بروزرسانی</button>
        <button type="button" onClick={() => { setSelected(null); setForm(emptyForm); setFormError(''); setMode('create'); }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-[11px] font-bold text-white hover:bg-[#ed4c14]"><AppIcon name="plus" size={15} /> افزودن محصول</button></div>
    </header>

    <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
      <div className="flex flex-col gap-3 border-b border-[#edf0f3] px-4 py-4 dark:border-white/[0.07] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><h2 className="text-sm font-bold text-[#252a31] dark:text-white">فهرست محصولات</h2><p className="mt-1 text-[10px] text-[#9299a3]">{loading ? 'در حال دریافت اطلاعات...' : nf.format(pagination.total) + ' محصول در مجموع'}</p></div>
        <span className="flex items-center gap-2 text-[10px] text-[#9299a3]"><span className="h-1.5 w-1.5 rounded-full bg-[#ff5a1f]" />اطلاعات زنده از پایگاه داده</span>
      </div>
      <div className="grid gap-3 border-b border-[#edf0f3] p-4 dark:border-white/[0.07] sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.7fr)_minmax(160px,1fr)_minmax(140px,.8fr)_minmax(150px,.9fr)_auto] sm:p-5">
        <label className="relative block"><span className="sr-only">جست‌وجو</span><AppIcon name="search" size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a0a6af]" /><input value={filters.search} onChange={(e) => setFilters((v) => ({ ...v, search: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); setApplied({ ...filters }); } }} placeholder="نام یا کد محصول..." className={input + ' pr-9'} /></label>
        <select aria-label="دسته‌بندی" value={filters.category} onChange={(e) => setFilters((v) => ({ ...v, category: e.target.value }))} className={input}><option value="">همه دسته‌بندی‌ها</option>{categoryOptions.map((item) => <option key={item._id} value={item._id}>{item.label}</option>)}</select>
        <select aria-label="وضعیت" value={filters.status} onChange={(e) => setFilters((v) => ({ ...v, status: e.target.value as Filters['status'] }))} className={input}><option value="all">همه وضعیت‌ها</option><option value="active">فعال</option><option value="inactive">غیرفعال</option></select>
        <select aria-label="مرتب‌سازی" value={filters.sort} onChange={(e) => setFilters((v) => ({ ...v, sort: e.target.value as Filters['sort'] }))} className={input}><option value="newest">جدیدترین</option><option value="oldest">قدیمی‌ترین</option><option value="price-asc">ارزان‌ترین</option><option value="price-desc">گران‌ترین</option><option value="name">نام محصول</option></select>
        <div className="flex gap-2"><button type="button" onClick={() => { setPage(1); setApplied({ ...filters }); }} className="h-11 flex-1 rounded-xl bg-[#17191d] px-4 text-[10px] font-bold text-white dark:bg-[#ff5a1f]">اعمال فیلتر</button><button type="button" title="پاک‌کردن فیلترها" onClick={() => { setFilters(initialFilters); setApplied(initialFilters); setPage(1); }} className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e7e9ed] text-[#7b8490] hover:text-[#ff5a1f] dark:border-white/10"><AppIcon name="close" size={15} /></button></div>
      </div>
      {error && <div className="m-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-[11px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/[0.08] dark:text-rose-300"><span>{error}</span><button type="button" onClick={() => setReload((v) => v + 1)} className="font-bold underline">تلاش مجدد</button></div>}
      <div className="overflow-x-auto"><table className="w-full min-w-[900px] border-separate border-spacing-0 text-right">
        <thead><tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035]">{['محصول', 'کد محصول', 'دسته‌بندی', 'قیمت', 'موجودی', 'وضعیت', 'عملیات'].map((name) => <th key={name} className="border-b border-[#edf0f3] px-4 py-3 font-semibold dark:border-white/[0.07]">{name}</th>)}</tr></thead>
        <tbody>
          {loading && Array.from({ length: 5 }).map((_, i) => <tr key={i}>{Array.from({ length: 7 }).map((__, j) => <td key={j} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]"><div className="h-8 animate-pulse rounded-lg bg-[#eef0f3] dark:bg-white/[0.07]" /></td>)}</tr>)}
          {!loading && !error && products.map((product) => {
            const image = product.images?.find((item) => item.isPrimary) ?? product.images?.[0];
            const stock = stockOf(product);
            return <tr key={product._id} className="text-[11px] hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]">
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]"><div className="flex items-center gap-3"><div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#edf0f3] bg-[#f7f8fa] dark:border-white/10">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image?.url || '/images/products/dfault-product-image.png'} alt={image?.alt || product.name} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/products/dfault-product-image.png'; }} /></div><div className="min-w-0"><p className="max-w-56 truncate font-bold text-[#343a43] dark:text-white/85">{product.name}</p><p className="mt-1 text-[9px] text-[#a0a6af]">{product.isFeatured ? 'ویژه · ' : ''}{product.hasVariants ? 'دارای تنوع' : ''}</p></div></div></td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 font-mono text-[10px] text-[#7e8792] dark:border-white/[0.06]">{product.productCode}</td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 text-[#737c88] dark:border-white/[0.06]">{categoryOf(product)}</td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 font-semibold text-[#343a43] dark:border-white/[0.06] dark:text-white/75">{money(product.price)}{product.compareAtPrice != null && product.compareAtPrice > product.price && <p className="mt-1 text-[9px] font-normal text-[#a0a6af] line-through">{money(product.compareAtPrice)}</p>}</td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]"><span className={stock === 0 ? 'font-semibold text-rose-500' : stock < 5 ? 'font-semibold text-amber-500' : 'text-[#59616c] dark:text-white/65'}>{nf.format(stock)} عدد</span></td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]"><span className={product.isActive ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' : 'rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-500 dark:bg-white/[0.07] dark:text-white/45'}>{product.isActive ? 'فعال' : 'غیرفعال'}</span></td>
              <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]"><div className="flex gap-1">
                <button type="button" title="جزئیات" onClick={() => void openProduct(product, 'view')} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7c8793] hover:bg-[#f1f3f5] hover:text-[#ff5a1f]"><AppIcon name="file" size={15} /></button>
                <button type="button" title="ویرایش" onClick={() => void openProduct(product, 'edit')} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7c8793] hover:bg-[#fff0e9] hover:text-[#ff5a1f]"><AppIcon name="edit" size={15} /></button>
                <button type="button" title="غیرفعال‌سازی" disabled={!product.isActive} onClick={() => { setSelected(product); setForm(formFrom(product)); setMode('view'); setConfirmArchive(true); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a0a6af] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"><AppIcon name="minus-circle" size={15} /></button>
              </div></td>
            </tr>;
          })}
          {!loading && !error && products.length === 0 && <tr><td colSpan={7} className="px-4 py-16 text-center"><AppIcon name="package" size={22} /><p className="mt-3 text-xs font-bold text-[#4c5561] dark:text-white/75">محصولی پیدا نشد</p><p className="mt-1 text-[10px] text-[#9299a3]">فیلترها را تغییر دهید یا دوباره جست‌وجو کنید.</p></td></tr>}
        </tbody>
      </table></div>
      <footer className="flex flex-col gap-3 border-t border-[#edf0f3] px-4 py-4 text-[10px] text-[#9299a3] dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3"><span>{pagination.total === 0 ? '۰ محصول' : 'نمایش ' + nf.format((page - 1) * pagination.limit + 1) + ' تا ' + nf.format(Math.min(page * pagination.limit, pagination.total)) + ' از ' + nf.format(pagination.total) + ' محصول'}</span>
          <label className="flex items-center gap-2">تعداد در صفحه<select value={filters.limit} onChange={(e) => { const limit = e.target.value; setFilters((v) => ({ ...v, limit })); setPage(1); setApplied((v) => ({ ...v, limit })); }} className="h-8 rounded-lg border border-[#e7e9ed] bg-white px-2 dark:border-white/10 dark:bg-[#1d222a]"><option value="12">۱۲</option><option value="24">۲۴</option><option value="50">۵۰</option></select></label></div>
        <div className="flex items-center gap-1 self-end sm:self-auto"><button type="button" disabled={!pagination.hasPreviousPage || loading} onClick={() => setPage((v) => Math.max(1, v - 1))} className="flex h-8 items-center gap-1 rounded-lg border border-[#e7e9ed] px-3 disabled:opacity-40 dark:border-white/10"><AppIcon name="chevron" size={13} /> قبلی</button><span className="min-w-20 text-center">{nf.format(page)} از {nf.format(pagination.totalPages)}</span><button type="button" disabled={!pagination.hasNextPage || loading} onClick={() => setPage((v) => v + 1)} className="flex h-8 items-center gap-1 rounded-lg border border-[#e7e9ed] px-3 disabled:opacity-40 dark:border-white/10">بعدی <AppIcon name="chevron-left" size={13} /></button></div>
      </footer>
    </section>

    {mounted && mode && createPortal(<div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget && !formLoading && !archiveLoading) closeModal(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="product-dialog-title" className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[#e7e9ed] bg-[#fbfaf8] shadow-2xl dark:border-white/10 dark:bg-[#1b2025] sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-[#e9e7e2] px-4 py-4 dark:border-white/10 sm:px-6"><div><p className="text-[9px] font-bold tracking-[.16em] text-[#ff5a1f]">{mode === 'create' ? 'NEW CATALOG ITEM' : mode === 'edit' ? 'EDIT CATALOG ITEM' : 'PRODUCT DETAILS'}</p><h2 id="product-dialog-title" className="mt-1 text-base font-extrabold text-[#252a31] dark:text-white">{mode === 'create' ? 'افزودن محصول جدید' : mode === 'edit' ? 'ویرایش محصول' : 'جزئیات محصول'}</h2></div><button type="button" aria-label="بستن" onClick={closeModal} disabled={formLoading || archiveLoading} className="flex h-10 w-10 items-center justify-center rounded-full text-[#7d858f] hover:bg-[#eeeae4] hover:text-[#ff5a1f]"><AppIcon name="close" size={20} /></button></header>
        <div className="order-modal-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {formError && <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>}
          {confirmArchive ? <div className="mx-auto max-w-lg py-10 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10"><AppIcon name="minus-circle" size={25} /></div><h3 className="mt-4 text-sm font-bold text-[#303740] dark:text-white">غیرفعال‌سازی محصول</h3><p className="mt-2 text-[11px] leading-7 text-[#7e8792] dark:text-white/55">محصول «{selected?.name}» از فهرست محصولات فعال خارج می‌شود. اطلاعات آن حذف نخواهد شد.</p>{archiveError && <p className="mt-3 text-[11px] text-rose-600">{archiveError}</p>}<div className="mt-6 flex justify-center gap-2"><button type="button" onClick={() => setConfirmArchive(false)} className={action + ' border border-[#e3e5e8] text-[#66707c] dark:border-white/10'}>انصراف</button><button type="button" onClick={() => void archive()} disabled={archiveLoading} className={action + ' bg-rose-600 text-white'}>{archiveLoading ? 'در حال انجام...' : 'تأیید غیرفعال‌سازی'}</button></div></div>
          : mode === 'view' ? <div className="space-y-6">
            {detailsLoading && <div className="h-1 animate-pulse bg-[#ff5a1f]/50" />}
            <div className="grid gap-5 md:grid-cols-[220px_1fr]"><div className="overflow-hidden rounded-2xl border border-[#e8e5df] bg-white p-2 dark:border-white/10 dark:bg-white/[0.03]">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={(selected?.images?.find((item) => item.isPrimary) ?? selected?.images?.[0])?.url || '/images/products/dfault-product-image.png'} alt={selected?.name ?? ''} className="aspect-square w-full rounded-xl object-cover" /></div>
              <div className="flex flex-col justify-center"><div className="flex gap-2"><span className="rounded-full bg-[#fff0e9] px-3 py-1 text-[9px] font-bold text-[#e65322] dark:bg-[#ff5a1f]/10">{selected?.isActive ? 'فعال' : 'غیرفعال'}</span>{selected?.isFeatured && <span className="rounded-full bg-amber-50 px-3 py-1 text-[9px] font-bold text-amber-700">محصول ویژه</span>}</div><h3 className="mt-3 text-xl font-extrabold text-[#252a31] dark:text-white">{selected?.name}</h3><p className="mt-2 text-[11px] text-[#9299a3]">{selected?.brand || 'بدون برند'} · {selected ? categoryOf(selected) : '—'}</p><p className="mt-4 text-lg font-extrabold text-[#ff5a1f]">{money(selected?.price ?? 0)}</p>{selected?.summary && <p className="mt-3 text-[11px] leading-7 text-[#727b86] dark:text-white/55">{selected.summary}</p>}</div></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['کد محصول', selected?.productCode], ['شناسه URL', selected?.slug], ['موجودی', nf.format(selected ? stockOf(selected) : 0) + ' عدد'], ['تعداد تصاویر', nf.format(selected?.images?.length ?? 0)]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#e9e6df] bg-white px-4 py-3 dark:border-white/10 dark:bg-white/[0.025]"><p className="text-[9px] text-[#9aa0a8]">{label}</p><p className="mt-1 break-all text-[11px] font-bold text-[#454d57] dark:text-white/75">{value || '—'}</p></div>)}</div>
            {selected?.description && <section><h4 className="mb-2 text-xs font-bold text-[#3d4650] dark:text-white/80">توضیحات</h4><p className="whitespace-pre-wrap rounded-xl bg-white p-4 text-[11px] leading-8 text-[#68717d] dark:bg-white/[0.03] dark:text-white/60">{selected.description}</p></section>}
            {selected?.specifications?.length > 0 && <section><h4 className="mb-2 text-xs font-bold text-[#3d4650] dark:text-white/80">مشخصات فنی</h4><div className="overflow-hidden rounded-xl border border-[#e9e6df] dark:border-white/10">{selected.specifications.map((spec, i) => <div key={i} className="grid grid-cols-2 border-b border-[#eeeae4] px-4 py-3 text-[10px] last:border-0 dark:border-white/[0.06]"><span className="text-[#9299a3]">{spec.name}</span><span className="font-semibold text-[#4e5660] dark:text-white/70">{spec.value}</span></div>)}</div></section>}
            {selected?.hasVariants && <section><h4 className="mb-2 text-xs font-bold text-[#3d4650] dark:text-white/80">تنوع‌های محصول</h4><div className="space-y-2">{selected.variants.map((item, i) => <div key={item._id ?? i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9e6df] bg-white px-4 py-3 text-[10px] dark:border-white/10 dark:bg-white/[0.025]"><div><p className="font-bold text-[#454d57] dark:text-white/80">{item.name}</p><p className="mt-1 text-[#9299a3]">{item.sku} · موجودی {nf.format(item.stock)}</p></div><p className="font-bold text-[#ff5a1f]">{money(item.price)}</p></div>)}</div></section>}
          </div>
          : <form id="product-form" onSubmit={submit} className="space-y-7">
            <section><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-extrabold text-[#303740] dark:text-white">اطلاعات پایه</h3><span className="text-[9px] text-[#a0a6af]">فیلدهای ستاره‌دار الزامی هستند</span></div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className={field}>نام محصول *<input required minLength={2} maxLength={180} value={form.name} onChange={(e) => update('name', e.target.value)} className={input} /></label>
                <label className={field}>کد محصول *<input required value={form.productCode} onChange={(e) => update('productCode', e.target.value)} className={input} dir="ltr" /></label>
                <label className={field}>شناسه URL *<input required minLength={2} pattern="[a-zA-Z0-9-]+" value={form.slug} onChange={(e) => update('slug', e.target.value)} className={input} dir="ltr" /></label>
                <label className={field}>دسته‌بندی *<select required value={form.category} onChange={(e) => update('category', e.target.value)} className={input}><option value="">انتخاب دسته‌بندی</option>{categoryOptions.map((item) => <option key={item._id} value={item._id}>{item.label}</option>)}</select></label>
                <label className={field}>برند<input maxLength={100} value={form.brand} onChange={(e) => update('brand', e.target.value)} className={input} /></label>
                <label className={field}>ترتیب نمایش<input type="number" min="0" step="1" value={form.sortOrder} onChange={(e) => update('sortOrder', e.target.value)} className={input} /></label>
                <label className={field}>قیمت فروش (تومان) *<input required type="number" min="0" step="1" value={form.price} onChange={(e) => update('price', e.target.value)} className={input} dir="ltr" /></label>
                <label className={field}>قیمت قبل از تخفیف<input type="number" min="0" step="1" value={form.compareAtPrice} onChange={(e) => update('compareAtPrice', e.target.value)} className={input} dir="ltr" /></label>
                {!form.hasVariants && <label className={field}>موجودی<input type="number" min="0" step="1" value={form.stock} onChange={(e) => update('stock', e.target.value)} className={input} dir="ltr" /></label>}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className={field}>خلاصه محصول<textarea maxLength={500} rows={2} value={form.summary} onChange={(e) => update('summary', e.target.value)} className={input + ' h-auto py-3'} /></label><label className={field}>توضیحات<textarea maxLength={10000} rows={2} value={form.description} onChange={(e) => update('description', e.target.value)} className={input + ' h-auto py-3'} /></label></div>
              <label className="mt-4 block text-[10px] font-semibold text-[#68717d] dark:text-white/60">برچسب‌ها<input value={form.tags} onChange={(e) => update('tags', e.target.value)} className={input + ' mt-1.5'} placeholder="گیمینگ، بی‌سیم، بلوتوث (با کاما جدا کنید)" /></label>
              <div className="mt-4 flex flex-wrap gap-5">{([['hasVariants', 'این محصول تنوع دارد'], ['isFeatured', 'محصول ویژه'], ['isActive', 'محصول فعال']] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-[10px] font-semibold text-[#66707c] dark:text-white/65"><input type="checkbox" checked={form[key]} onChange={(e) => update(key, e.target.checked)} className="h-4 w-4 accent-[#ff5a1f]" />{label}</label>)}</div>
            </section>
            <section className="border-t border-[#e9e6df] pt-5 dark:border-white/10"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-extrabold text-[#303740] dark:text-white">تصاویر محصول</h3><button type="button" onClick={() => update('images', [...form.images, { url: '', alt: '', isPrimary: form.images.length === 0 }])} className="text-[10px] font-bold text-[#ff5a1f]">+ افزودن آدرس تصویر</button></div><p className="mb-3 text-[9px] text-[#999fa7]">آپلود فایل در API فعلی وجود ندارد؛ آدرس مستقیم تصویر ثبت می‌شود.</p>
              {form.images.map((item, i) => <div key={i} className="mb-2 grid gap-2 rounded-xl border border-[#e9e6df] bg-white p-3 dark:border-white/10 dark:bg-white/[0.025] sm:grid-cols-[1fr_1fr_auto_auto]"><input value={item.url} onChange={(e) => update('images', form.images.map((v, j) => ({ ...v, ...(i === j ? { url: e.target.value } : {}) })))} className={input} placeholder="https://example.com/image.jpg" dir="ltr" /><input value={item.alt ?? ''} onChange={(e) => update('images', form.images.map((v, j) => ({ ...v, ...(i === j ? { alt: e.target.value } : {}) })))} className={input} placeholder="متن جایگزین" /><label className="flex items-center gap-1 text-[9px] text-[#737c88]"><input type="radio" checked={item.isPrimary === true} onChange={() => update('images', form.images.map((v, j) => ({ ...v, isPrimary: i === j })))} className="accent-[#ff5a1f]" /> اصلی</label><button type="button" onClick={() => update('images', form.images.filter((_, j) => i !== j))} className="text-[10px] text-rose-500">حذف</button></div>)}
              {form.images.length === 0 && <p className="rounded-xl border border-dashed border-[#dedbd4] py-5 text-center text-[10px] text-[#a0a6af]">هنوز تصویری ثبت نشده است.</p>}
            </section>
            <section className="border-t border-[#e9e6df] pt-5 dark:border-white/10"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-extrabold text-[#303740] dark:text-white">مشخصات فنی</h3><button type="button" onClick={() => update('specifications', [...form.specifications, { name: '', value: '' }])} className="text-[10px] font-bold text-[#ff5a1f]">+ افزودن مشخصه</button></div>
              {form.specifications.map((item, i) => <div key={i} className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-2"><input value={item.name} onChange={(e) => update('specifications', form.specifications.map((v, j) => i === j ? { ...v, name: e.target.value } : v))} className={input} placeholder="عنوان؛ مثلاً وزن" /><input value={item.value} onChange={(e) => update('specifications', form.specifications.map((v, j) => i === j ? { ...v, value: e.target.value } : v))} className={input} placeholder="مقدار؛ مثلاً ۲۵۰ گرم" /><button type="button" onClick={() => update('specifications', form.specifications.filter((_, j) => i !== j))} className="px-2 text-rose-500">×</button></div>)}
              {form.specifications.length === 0 && <p className="text-[10px] text-[#a0a6af]">مشخصه‌ای اضافه نشده است.</p>}
            </section>
            {form.hasVariants && <section className="border-t border-[#e9e6df] pt-5 dark:border-white/10"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-extrabold text-[#303740] dark:text-white">تنوع‌های محصول</h3><button type="button" onClick={() => update('variants', [...form.variants, { name: '', sku: '', price: Number(form.price) || 0, compareAtPrice: null, stock: 0, isActive: true }])} className="text-[10px] font-bold text-[#ff5a1f]">+ افزودن تنوع</button></div>
              {form.variants.map((variant, i) => <div key={variant._id ?? i} className="mb-3 grid gap-3 rounded-xl border border-[#e9e6df] bg-white p-3 dark:border-white/10 dark:bg-white/[0.025] sm:grid-cols-2 lg:grid-cols-4">
                <label className={field}>نام تنوع<input value={variant.name} onChange={(e) => update('variants', form.variants.map((v, j) => i === j ? { ...v, name: e.target.value } : v))} className={input} placeholder="مثلاً مشکی" /></label>
                <label className={field}>SKU<input value={variant.sku} onChange={(e) => update('variants', form.variants.map((v, j) => i === j ? { ...v, sku: e.target.value } : v))} className={input} dir="ltr" /></label>
                <label className={field}>قیمت<input type="number" min="0" value={variant.price} onChange={(e) => update('variants', form.variants.map((v, j) => i === j ? { ...v, price: Number(e.target.value) } : v))} className={input} /></label>
                <label className={field}>موجودی<input type="number" min="0" step="1" value={variant.stock} onChange={(e) => update('variants', form.variants.map((v, j) => i === j ? { ...v, stock: Number(e.target.value) } : v))} className={input} /></label>
                <label className="flex items-center gap-2 text-[10px] text-[#737c88]"><input type="checkbox" checked={variant.isActive} onChange={(e) => update('variants', form.variants.map((v, j) => i === j ? { ...v, isActive: e.target.checked } : v))} className="accent-[#ff5a1f]" /> فعال</label>
                <button type="button" onClick={() => update('variants', form.variants.filter((_, j) => i !== j))} className="text-right text-[10px] text-rose-500">حذف این تنوع</button>
              </div>)}
              {form.variants.length === 0 && <p className="text-[10px] text-rose-500">برای ذخیره محصول دارای تنوع، حداقل یک تنوع اضافه کنید.</p>}
            </section>}
          </form>}
        </div>
        <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#e9e7e2] bg-white/80 px-4 py-3 dark:border-white/10 dark:bg-[#1b2025] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex gap-2">{mode === 'view' && !confirmArchive && selected?.isActive && <button type="button" onClick={() => setConfirmArchive(true)} className={action + ' text-rose-600 hover:bg-rose-50'}><AppIcon name="minus-circle" size={14} /> غیرفعال‌سازی</button>}{mode === 'view' && !confirmArchive && <button type="button" onClick={() => { setMode('edit'); setFormError(''); }} className={action + ' bg-[#ff5a1f] text-white'}><AppIcon name="edit" size={14} /> ویرایش محصول</button>}</div>
          <div className="flex justify-end gap-2"><button type="button" onClick={closeModal} disabled={formLoading || archiveLoading} className={action + ' border border-[#e3e5e8] text-[#66707c] dark:border-white/10 dark:text-white/65'}>بستن</button>{formMode && <button type="submit" form="product-form" disabled={formLoading || detailsLoading} className={action + ' bg-[#ff5a1f] text-white'}>{formLoading ? 'در حال ذخیره...' : mode === 'create' ? 'ثبت محصول' : 'ذخیره تغییرات'}</button>}</div>
        </footer>
      </section>
    </div>, document.body)}
  </div>;
}
