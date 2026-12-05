'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRequestClient } from '@/hooks/use-request-client';

type Category = {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  parent: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
};

type CategoryForm = {
  name: string;
  slug: string;
  description: string;
};

const emptyForm: CategoryForm = { name: '', slug: '', description: '' };
const inputClass =
  'h-11 w-full rounded-xl border border-[#e7e9ed] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';

export default function CategoryManager({ parentId = null }: { parentId?: string | null }) {
  const request = useRequestClient();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editing, setEditing] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<Category[]>({
        url: '/api/admin/categories?status=all',
        errorTitle: 'دریافت دسته‌بندی‌ها',
      });
      setCategories(result?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت دسته‌بندی‌ها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  const parentCategory = useMemo(
    () => (parentId ? categories.find((category) => category._id === parentId) ?? null : null),
    [categories, parentId],
  );

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((category) =>
          parentId ? String(category.parent ?? '') === parentId : !category.parent,
        )
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'fa')),
    [categories, parentId],
  );

  const activeCount = visibleCategories.filter((category) => category.isActive).length;

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  function openEdit(category: Category) {
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? '',
    });
    setError('');
    setModalOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim(),
      ...(!editing ? { parent: parentId } : {}),
    };

    try {
      await request<Category>({
        method: editing ? 'patch' : 'post',
        url: editing ? '/api/admin/categories/' + editing._id : '/api/admin/categories',
        data: payload,
        errorTitle: editing ? 'ویرایش دسته‌بندی' : 'ایجاد دسته‌بندی',
        successMessage: editing ? 'دسته‌بندی ویرایش شد' : 'دسته‌بندی ایجاد شد',
      });
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره دسته‌بندی ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(category: Category) {
    setError('');
    try {
      await request({
        method: 'patch',
        url: '/api/admin/categories/' + category._id,
        data: { isActive: !category.isActive },
        errorTitle: 'تغییر وضعیت دسته‌بندی',
        successMessage: category.isActive ? 'دسته‌بندی غیرفعال شد' : 'دسته‌بندی فعال شد',
      });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت دسته‌بندی ناموفق بود');
    }
  }

  async function removeCategory(category: Category) {
    if (!window.confirm('دسته‌بندی «' + category.name + '» حذف شود؟')) return;

    setError('');
    try {
      await request({
        method: 'delete',
        url: '/api/admin/categories/' + category._id,
        errorTitle: 'حذف دسته‌بندی',
        successMessage: 'دسته‌بندی حذف شد',
      });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'حذف دسته‌بندی ناموفق بود');
    }
  }

  if (parentId && !loading && !parentCategory && !error) {
    return (
      <div dir="rtl" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
        دسته‌بندی والد پیدا نشد.
        <Link href="/admin/groups" className="mr-3 font-bold underline">بازگشت به دسته‌بندی‌ها</Link>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3]">
            <Link href="/admin" className="hover:text-[#ff5a1f]">داشبورد</Link>
            <span>/</span>
            <Link href="/admin/groups" className="hover:text-[#ff5a1f]">دسته‌بندی‌ها</Link>
            {parentCategory && <><span>/</span><span className="text-[#ff5a1f]">{parentCategory.name}</span></>}
          </div>
          <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">
            {parentCategory ? 'زیر‌دسته‌های ' + parentCategory.name : 'مدیریت دسته‌بندی‌ها'}
          </h1>
          <p className="mt-2 text-xs text-[#8d949e] dark:text-white/45">
            {parentCategory
              ? 'زیر‌دسته‌های این بخش را مدیریت کنید یا وارد سطح بعدی شوید.'
              : 'دسته‌بندی‌های اصلی و ساختار چندسطحی محصولات را مدیریت کنید.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white"
        >
          افزودن {parentCategory ? 'زیر‌دسته' : 'دسته‌بندی'}
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e9ebef] bg-white p-4 dark:border-white/10 dark:bg-[#20242c]">
          <p className="text-[10px] text-[#9299a3]">تعداد این سطح</p>
          <strong className="mt-2 block text-2xl text-[#252a31] dark:text-white">{visibleCategories.length.toLocaleString('fa-IR')}</strong>
        </div>
        <div className="rounded-2xl border border-[#e9ebef] bg-white p-4 dark:border-white/10 dark:bg-[#20242c]">
          <p className="text-[10px] text-[#9299a3]">دسته‌بندی‌های فعال</p>
          <strong className="mt-2 block text-2xl text-[#252a31] dark:text-white">{activeCount.toLocaleString('fa-IR')}</strong>
        </div>
        <div className="rounded-2xl border border-[#e9ebef] bg-white p-4 dark:border-white/10 dark:bg-[#20242c]">
          <p className="text-[10px] text-[#9299a3]">وضعیت دریافت اطلاعات</p>
          <strong className="mt-2 block text-sm text-[#252a31] dark:text-white">{loading ? 'در حال دریافت...' : 'اطلاعات پایگاه داده'}</strong>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
        <div className="flex flex-col gap-2 border-b border-[#edf0f3] px-5 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#303740] dark:text-white">فهرست دسته‌بندی‌ها</h2>
            <p className="mt-1 text-[10px] text-[#9299a3]">نامک‌ها باید انگلیسی، معنادار و یکتا باشند.</p>
          </div>
          {parentCategory && (
            <Link href="/admin/groups" className="text-[10px] font-bold text-[#e94b12] hover:underline dark:text-[#ff8c63]">
              بازگشت به دسته‌بندی‌های اصلی
            </Link>
          )}
        </div>

        {error && <p className="m-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035]">
                {['عنوان دسته‌بندی', 'نامک (Slug)', 'زیر‌دسته‌ها', 'وضعیت', 'مدیریت محصولات', 'عملیات'].map((label) => (
                  <th key={label} className="border-b border-[#edf0f3] px-4 py-3 font-semibold dark:border-white/10">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 4 }).map((_, index) => (
                <tr key={index}>
                  {Array.from({ length: 6 }).map((__, cell) => (
                    <td key={cell} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="h-8 animate-pulse rounded-lg bg-[#eef0f3] dark:bg-white/[0.07]" />
                    </td>
                  ))}
                </tr>
              ))}
              {!loading && visibleCategories.map((category) => {
                const childCount = categories.filter((item) => String(item.parent ?? '') === category._id).length;
                return (
                  <tr key={category._id} className="text-[11px] hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]">
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="font-bold text-[#343a43] dark:text-white/85">{category.name}</div>
                      {category.description && <p className="mt-1 max-w-xs truncate text-[9px] text-[#9299a3]">{category.description}</p>}
                    </td>
                    <td dir="ltr" className="border-b border-[#f0f1f3] px-4 py-4 font-mono text-[10px] text-[#9299a3] dark:border-white/[0.06]">{category.slug}</td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 text-[#59616c] dark:border-white/[0.06]">
                      <Link href={'/admin/subgroups?parent=' + category._id} className="font-semibold text-[#e94b12] hover:underline dark:text-[#ff8c63]">
                        {childCount.toLocaleString('fa-IR')} مورد · مشاهده
                      </Link>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <span className={category.isActive ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-500 dark:bg-white/[0.07] dark:text-white/50'}>
                        {category.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <Link href={'/admin/products?category=' + category._id} className="inline-flex rounded-lg bg-[#fff0e9] px-3 py-2 text-[10px] font-semibold text-[#e94b12] dark:bg-[#ff5a1f]/10 dark:text-[#ff8c63]">
                        مشاهده محصولات
                      </Link>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(category)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10">ویرایش</button>
                        <button type="button" onClick={() => void toggleStatus(category)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10">{category.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button>
                        <button type="button" onClick={() => void removeCategory(category)} className="rounded-lg border border-rose-200 px-3 py-2 text-[10px] text-rose-600 dark:border-rose-500/20">حذف</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && visibleCategories.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-14 text-center text-xs text-[#9299a3]">در این سطح دسته‌بندی‌ای ثبت نشده است.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setModalOpen(false);
        }}>
          <form onSubmit={submit} dir="rtl" className="w-full max-w-lg rounded-2xl bg-white p-5 text-[#202326] shadow-2xl dark:bg-[#20242c] dark:text-white sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-[#9299a3]">مدیریت دسته‌بندی‌ها</p>
                <h2 className="mt-1 text-base font-extrabold">{editing ? 'ویرایش دسته‌بندی' : 'افزودن دسته‌بندی'}</h2>
              </div>
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="text-2xl text-[#9299a3]">×</button>
            </div>
            <label className="mb-4 block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              عنوان فارسی <span className="text-rose-500">*</span>
              <input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} className={inputClass} placeholder="مثلاً لپ‌تاپ" />
            </label>
            <label className="mb-2 block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              نامک انگلیسی (Slug) <span className="text-rose-500">*</span>
              <input
                required
                minLength={2}
                maxLength={120}
                pattern="[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*"
                title="فقط حروف انگلیسی، عدد و خط تیره بین کلمات مجاز است."
                value={form.slug}
                onChange={(event) => setForm((value) => ({ ...value, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') }))}
                className={inputClass + ' font-mono'}
                dir="ltr"
                placeholder="laptops"
              />
            </label>
            <p className="mb-4 text-[9px] leading-5 text-[#9299a3]">نامک باید ترجمه یا اصطلاح انگلیسی دقیق عنوان باشد؛ از شناسه تصادفی، حروف بی‌معنا و نامک تکراری استفاده نکنید. تغییر نامک می‌تواند آدرس‌های وابسته را تغییر دهد.</p>
            <label className="mb-4 block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              توضیحات
              <textarea rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} className="w-full rounded-xl border border-[#e7e9ed] bg-white px-3 py-3 text-xs outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white" />
            </label>
            {error && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-[#e7e9ed] px-4 text-xs dark:border-white/10">انصراف</button>
              <button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ذخیره'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
