'use client';

import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Brand = { _id: string; name: string; slug: string; isActive: boolean; sortOrder: number };
type BrandForm = { name: string; slug: string };
const empty: BrandForm = { name: '', slug: '' };
const input =
  'h-11 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';

export default function BrandsPage() {
  const request = useRequestClient();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [form, setForm] = useState<BrandForm>(empty);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<Brand[]>({
        url: '/api/admin/brands',
        errorTitle: 'دریافت برندها',
      });
      setBrands(result?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت برندها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(empty);
    setError('');
  }
  function openEdit(brand: Brand) {
    setEditing(brand);
    setForm({ name: brand.name, slug: brand.slug });
    setError('');
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await request<Brand>({
        method: editing ? 'patch' : 'post',
        url: editing ? '/api/admin/brands/' + editing._id : '/api/admin/brands',
        data: editing ? form : { ...form, sortOrder: brands.length + 1 },
        errorTitle: editing ? 'ویرایش برند' : 'ثبت برند',
        successMessage: editing ? 'برند ویرایش شد' : 'برند جدید ثبت شد',
      });
      setEditing(null);
      setForm(empty);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره برند ناموفق بود');
    } finally {
      setSaving(false);
    }
  }
  async function toggle(brand: Brand) {
    try {
      if (brand.isActive)
        await request({
          method: 'delete',
          url: '/api/admin/brands/' + brand._id,
          errorTitle: 'غیرفعال‌سازی برند',
          successMessage: 'برند غیرفعال شد',
        });
      else
        await request({
          method: 'patch',
          url: '/api/admin/brands/' + brand._id,
          data: { isActive: true },
          errorTitle: 'فعال‌سازی برند',
          successMessage: 'برند فعال شد',
        });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت برند ناموفق بود');
    }
  }

  const modal = editing ? (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) openCreate();
      }}
    >
      <form
        onSubmit={submit}
        dir="rtl"
        className="w-full max-w-lg rounded-2xl bg-white p-5 text-[#202326] shadow-2xl dark:bg-[#20242c] dark:text-white sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-[#9299a3]">مدیریت برندها</p>
            <h2 className="mt-1 text-base font-extrabold">ویرایش برند</h2>
          </div>
          <button type="button" onClick={openCreate} className="text-2xl text-[#9299a3]">
            ×
          </button>
        </div>
        <label className="mb-4 block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
          نام برند <span className="text-rose-500">*</span>
          <input
            required
            minLength={2}
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
            className={input}
          />
        </label>
        <label className="block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
          شناسه برند (Slug) <span className="text-rose-500">*</span>
          <input
            required
            minLength={2}
            pattern="[a-zA-Z0-9-]+"
            value={form.slug}
            onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))}
            className={input}
            dir="ltr"
          />
        </label>
        <p className="mt-2 text-[9px] text-[#9299a3]">شناسه باید انگلیسی و بدون فاصله باشد.</p>
        {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="h-10 rounded-xl border border-[#e7e9ed] px-4 text-xs"
          >
            انصراف
          </button>
          <button
            disabled={saving}
            className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    </div>
  ) : null;

  return (
    <div dir="rtl" className="space-y-6">
      <header>
        <p className="mb-2 text-[11px] text-[#9299a3]">مدیریت محصولات / برندها</p>
        <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">مدیریت برندها</h1>
        <p className="mt-2 text-xs text-[#8d949e]">
          شناسه هر برند برای استفاده در آدرس‌ها و یکپارچگی داده نمایش داده می‌شود.
        </p>
      </header>
      <section className="rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]">
        <h2 className="mb-4 text-sm font-bold text-[#303740] dark:text-white">افزودن برند</h2>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
            نام برند <span className="text-rose-500">*</span>
            <input
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
              className={input}
              placeholder="مثلاً ASUS"
            />
          </label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
            شناسه انگلیسی <span className="text-rose-500">*</span>
            <input
              required
              minLength={2}
              pattern="[a-zA-Z0-9-]+"
              value={form.slug}
              onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))}
              className={input}
              dir="ltr"
              placeholder="asus"
            />
          </label>
          <button
            disabled={saving}
            className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            <AppIcon name="plus" size={14} />
            {saving ? 'در حال ثبت...' : 'ثبت برند'}
          </button>
        </form>
        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
        <div className="flex items-center justify-between border-b border-[#edf0f3] px-5 py-4 dark:border-white/10">
          <h2 className="text-sm font-bold text-[#303740] dark:text-white">فهرست برندها</h2>
          <span className="text-[10px] text-[#9299a3]">{brands.length} برند</span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[850px]">
            <div className="grid grid-cols-[minmax(150px,1.1fr)_minmax(130px,1fr)_minmax(90px,.7fr)_minmax(150px,auto)_minmax(190px,auto)] items-center gap-4 border-b border-[#edf0f3] bg-[#f7f8fa] px-5 py-3 text-[10px] font-semibold text-[#9299a3] dark:border-white/10 dark:bg-white/[0.03]">
              <span>نام برند</span>
              <span>شناسه برند</span>
              <span>وضعیت</span>
              <span>محصولات</span>
              <span>عملیات</span>
            </div>
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-14 animate-pulse rounded-lg bg-[#f0f1f3] dark:bg-white/[0.05]"
                  />
                ))}
              </div>
            ) : brands.length === 0 ? (
              <p className="p-12 text-center text-xs text-[#9299a3]">هنوز برندی ثبت نشده است.</p>
            ) : (
              <div className="divide-y divide-[#edf0f3] dark:divide-white/[0.06]">
                {brands.map((brand) => (
                  <div
                    key={brand._id}
                    className="grid grid-cols-[minmax(150px,1.1fr)_minmax(130px,1fr)_minmax(90px,.7fr)_minmax(150px,auto)_minmax(190px,auto)] items-center gap-4 px-5 py-4"
                  >
                    <p className="min-w-0 truncate text-xs font-bold text-[#303740] dark:text-white">
                      {brand.name}
                    </p>
                    <p className="min-w-0 truncate font-mono text-[10px] text-[#9299a3]" >
                      {brand.slug}
                    </p>
                    <div>
                      <span
                        className={
                          brand.isActive
                            ? 'inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'inline-flex rounded-full bg-[#f1f2f4] px-2.5 py-1 text-[10px] font-semibold text-[#777f89] dark:bg-white/[0.07] dark:text-white/60'
                        }
                      >
                        {brand.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>
                    <div>
                      <Link
                        href={`/admin/products?brand=${brand._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#fff0e9] px-3 py-2 text-[10px] font-semibold text-[#e94b12] dark:bg-[#ff5a1f]/10 dark:text-[#ff8c63]"
                      >
                        <AppIcon name="package" size={13} />
                        مشاهده محصولات
                      </Link>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(brand)}
                        className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10"
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggle(brand)}
                        className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10"
                      >
                        {brand.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      {mounted && modal && createPortal(modal, document.body)}
    </div>
  );
}
