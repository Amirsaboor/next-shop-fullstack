'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type ProductCategory = {
  _id: string;
  name: string;
  parent: string | null;
};

type Product = {
  _id: string;
  name: string;
  productCode: string;
  slug: string;
  category: { _id: string; name: string; slug: string } | string;
  images: { url: string; alt?: string; isPrimary?: boolean }[];
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  hasVariants: boolean;
  variants: { stock: number; isActive: boolean }[];
  isActive: boolean;
  isFeatured: boolean;
  createdAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type Filters = {
  search: string;
  category: string;
  status: 'all' | 'active' | 'inactive';
  sort: 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'name';
  limit: string;
};

const initialFilters: Filters = {
  search: '',
  category: '',
  status: 'all',
  sort: 'newest',
  limit: '12',
};

const numberFormat = new Intl.NumberFormat('fa-IR');
const formatNumber = (value: number) => numberFormat.format(value);
const formatMoney = (value: number) => `${formatNumber(value)} تومان`;

const inputClass =
  'h-11 w-full rounded-xl border border-[#e7e9ed] bg-white px-3 text-[11px] text-[#343a43] outline-none transition placeholder:text-[#a0a6af] focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';

function getStock(product: Product) {
  return product.hasVariants
    ? product.variants.reduce((total, variant) => total + (variant.isActive ? variant.stock : 0), 0)
    : product.stock;
}

function getCategoryName(product: Product) {
  return typeof product.category === 'string' ? '—' : product.category?.name ?? '—';
}

export default function ProductsPage() {
  const requestClient = useRequestClient();
  const requestId = useRef(0);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    async function loadCategories() {
      setCategoriesLoading(true);
      try {
        const response = await requestClient<ProductCategory[]>({
          url: '/api/admin/categories?status=all',
          errorTitle: 'دریافت دسته‌بندی‌ها',
        });
        if (isCurrent) setCategories(response?.data ?? []);
      } catch {
        if (isCurrent) setCategories([]);
      } finally {
        if (isCurrent) setCategoriesLoading(false);
      }
    }

    void loadCategories();
    return () => {
      isCurrent = false;
    };
  }, [requestClient]);

  const loadProducts = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setIsLoading(true);
    setError('');

    const params = new URLSearchParams({
      page: String(page),
      limit: appliedFilters.limit,
      status: appliedFilters.status,
      sort: appliedFilters.sort,
    });

    if (appliedFilters.search.trim()) params.set('search', appliedFilters.search.trim());
    if (appliedFilters.category) params.set('category', appliedFilters.category);

    try {
      const response = await requestClient<Product[]>({
        url: '/api/admin/products?' + params.toString(),
        errorTitle: 'دریافت محصولات',
      });

      if (currentRequestId !== requestId.current) return;

      if (!response?.data) {
        setProducts([]);
        setError('اطلاعات محصولات دریافت نشد.');
        return;
      }

      setProducts(response.data);
      if (response.pagination && typeof response.pagination === 'object') {
        setPagination(response.pagination as Pagination);
      }
    } catch (requestError) {
      if (currentRequestId !== requestId.current) return;
      setProducts([]);
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'در دریافت محصولات خطایی رخ داد. دوباره تلاش کنید.',
      );
    } finally {
      if (currentRequestId === requestId.current) setIsLoading(false);
    }
  }, [requestClient, page, appliedFilters]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts, reloadKey]);

  const applyFilters = () => {
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
  };

  const updateFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const categoryOptions = categories.map((category) => {
    const parent = categories.find((item) => item._id === category.parent);
    return {
      ...category,
      label: parent ? `${parent.name} / ${category.name}` : category.name,
    };
  });

  return (
    <div className="space-y-6" dir="rtl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3] dark:text-white/40">
            <Link href="/admin" className="transition hover:text-[#ff5a1f]">داشبورد</Link>
            <span>/</span>
            <span className="text-[#ff5a1f]">محصولات</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17191d] dark:text-white">
            مدیریت محصولات
          </h1>
          <p className="mt-2 text-xs text-[#8d949e] dark:text-white/45">
            فهرست محصولات، قیمت‌ها و وضعیت موجودی فروشگاه
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#e7e9ed] bg-white px-4 text-[11px] font-semibold text-[#626c79] transition hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"
        >
          <AppIcon name="activity" size={14} />
          بروزرسانی
        </button>
      </header>

      <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
        <div className="flex flex-col gap-3 border-b border-[#edf0f3] px-4 py-4 dark:border-white/[0.07] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-sm font-bold text-[#252a31] dark:text-white">فهرست محصولات</h2>
            <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
              {isLoading ? 'در حال دریافت اطلاعات...' : `${formatNumber(pagination.total)} محصول در مجموع`}
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-[#9299a3] dark:text-white/40">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff5a1f]" />
            اطلاعات زنده از پایگاه داده
          </div>
        </div>

        <div className="grid gap-3 border-b border-[#edf0f3] p-4 dark:border-white/[0.07] sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.7fr)_minmax(160px,1fr)_minmax(140px,.8fr)_minmax(150px,.9fr)_auto] sm:p-5">
          <label className="relative block">
            <span className="sr-only">جست‌وجوی محصول</span>
            <AppIcon name="search" size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a0a6af]" />
            <input
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') applyFilters();
              }}
              placeholder="نام یا کد محصول..."
              className={inputClass + ' pr-9'}
            />
          </label>

          <label>
            <span className="sr-only">دسته‌بندی</span>
            <select
              value={filters.category}
              onChange={(event) => updateFilter('category', event.target.value)}
              className={inputClass}
              disabled={categoriesLoading}
            >
              <option value="">همه دسته‌بندی‌ها</option>
              {categoryOptions.map((category) => (
                <option key={category._id} value={category._id}>{category.label}</option>
              ))}
            </select>
          </label>

          <label>
            <span className="sr-only">وضعیت محصول</span>
            <select
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value as Filters['status'])}
              className={inputClass}
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>
          </label>

          <label>
            <span className="sr-only">مرتب‌سازی</span>
            <select
              value={filters.sort}
              onChange={(event) => updateFilter('sort', event.target.value as Filters['sort'])}
              className={inputClass}
            >
              <option value="newest">جدیدترین</option>
              <option value="oldest">قدیمی‌ترین</option>
              <option value="price-asc">ارزان‌ترین</option>
              <option value="price-desc">گران‌ترین</option>
              <option value="name">نام محصول</option>
            </select>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={applyFilters}
              className="h-11 flex-1 rounded-xl bg-[#17191d] px-4 text-[10px] font-bold text-white transition hover:bg-[#30343b] dark:bg-[#ff5a1f] dark:hover:bg-[#ed4c14]"
            >
              اعمال فیلتر
            </button>
            <button
              type="button"
              onClick={clearFilters}
              title="پاک‌کردن فیلترها"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e7e9ed] text-[#7b8490] transition hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/55"
            >
              <AppIcon name="close" size={15} />
            </button>
          </div>
        </div>

        {error && (
          <div className="m-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[11px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/[0.08] dark:text-rose-300 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="self-start font-bold underline underline-offset-4"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[790px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035] dark:text-white/45">
                {['محصول', 'کد محصول', 'دسته‌بندی', 'قیمت', 'موجودی', 'وضعیت'].map((label) => (
                  <th key={label} className="border-b border-[#edf0f3] px-4 py-3 font-semibold dark:border-white/[0.07]">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && Array.from({ length: 5 }).map((_, index) => (
                <tr key={index}>
                  {Array.from({ length: 6 }).map((__, cellIndex) => (
                    <td key={cellIndex} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="h-8 animate-pulse rounded-lg bg-[#eef0f3] dark:bg-white/[0.07]" />
                    </td>
                  ))}
                </tr>
              ))}

              {!isLoading && !error && products.map((product) => {
                const stock = getStock(product);
                const primaryImage = product.images?.find((image) => image.isPrimary) ?? product.images?.[0];

                return (
                  <tr key={product._id} className="text-[11px] transition hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]">
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#edf0f3] bg-[#f7f8fa] dark:border-white/10 dark:bg-white/[0.04]">
                          {/* Use the local fallback when the product has no image or its image URL fails. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={primaryImage?.url || '/images/products/dfault-product-image.png'}
                            alt={primaryImage?.alt || product.name}
                            className="h-full w-full object-cover"
                            onError={(event) => {
                              event.currentTarget.onerror = null;
                              event.currentTarget.src = '/images/products/dfault-product-image.png';
                            }}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#343a43] dark:text-white/85">{product.name}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[9px] text-[#a0a6af] dark:text-white/35">
                            {product.isFeatured && <span className="text-[#ff5a1f]">ویژه</span>}
                            {product.hasVariants && <span>دارای تنوع</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 font-mono text-[10px] text-[#7e8792] dark:border-white/[0.06] dark:text-white/45">
                      {product.productCode}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 text-[#737c88] dark:border-white/[0.06] dark:text-white/55">
                      {getCategoryName(product)}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 font-semibold text-[#343a43] dark:border-white/[0.06] dark:text-white/75">
                      {formatMoney(product.price)}
                      {product.compareAtPrice != null && product.compareAtPrice > product.price && (
                        <p className="mt-1 text-[9px] font-normal text-[#a0a6af] line-through">{formatMoney(product.compareAtPrice)}</p>
                      )}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <span className={stock === 0 ? 'font-semibold text-rose-500' : stock < 5 ? 'font-semibold text-amber-500' : 'text-[#59616c] dark:text-white/65'}>
                        {formatNumber(stock)} عدد
                      </span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <span className={product.isActive
                        ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                        : 'rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-500 dark:bg-white/[0.07] dark:text-white/45'}
                      >
                        {product.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {!isLoading && !error && products.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f5f7] text-[#9aa1ab] dark:bg-white/[0.05]">
                      <AppIcon name="package" size={21} />
                    </div>
                    <p className="mt-3 text-xs font-bold text-[#4c5561] dark:text-white/75">محصولی پیدا نشد</p>
                    <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">فیلترها را تغییر دهید یا دوباره جست‌وجو کنید.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col gap-3 border-t border-[#edf0f3] px-4 py-4 text-[10px] text-[#9299a3] dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {pagination.total === 0
                ? '۰ محصول'
                : `نمایش ${formatNumber((page - 1) * pagination.limit + 1)} تا ${formatNumber(Math.min(page * pagination.limit, pagination.total))} از ${formatNumber(pagination.total)} محصول`}
            </span>
            <label className="flex items-center gap-2">
              تعداد در صفحه
              <select
                value={filters.limit}
                onChange={(event) => {
                  const value = event.target.value;
                  updateFilter('limit', value);
                  setPage(1);
                  setAppliedFilters((current) => ({ ...current, limit: value }));
                }}
                className="h-8 rounded-lg border border-[#e7e9ed] bg-white px-2 text-[10px] text-[#626c79] outline-none dark:border-white/10 dark:bg-[#1d222a] dark:text-white"
              >
                <option value="12">۱۲</option>
                <option value="24">۲۴</option>
                <option value="50">۵۰</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1 self-end sm:self-auto">
            <button
              type="button"
              disabled={!pagination.hasPreviousPage || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="flex h-8 items-center gap-1 rounded-lg border border-[#e7e9ed] px-3 transition hover:border-[#ffb69c] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10"
            >
              <AppIcon name="chevron" size={13} /> قبلی
            </button>
            <span className="min-w-20 text-center text-[#626c79] dark:text-white/60">
              {formatNumber(page)} از {formatNumber(pagination.totalPages)}
            </span>
            <button
              type="button"
              disabled={!pagination.hasNextPage || isLoading}
              onClick={() => setPage((current) => current + 1)}
              className="flex h-8 items-center gap-1 rounded-lg border border-[#e7e9ed] px-3 transition hover:border-[#ffb69c] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10"
            >
              بعدی <AppIcon name="chevron-left" size={13} />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
