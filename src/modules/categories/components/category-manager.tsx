'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

export default function CategoryManager({ parentId = null, initialParentId = null, viewMode = 'tree' }: { parentId?: string | null; initialParentId?: string | null; viewMode?: 'tree' | 'levels' }) {
  const request = useRequestClient();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [editing, setEditing] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState(1);
  // هر سطح انتخاب والد خودش را نگه می‌دارد تا جابه‌جایی بین تب‌ها انتخاب قبلی را پاک نکند.
  const [selectedParents, setSelectedParents] = useState<Record<number, string>>({});
  const selectedParentId = selectedParents[selectedLevel] ?? '';
  const initialParentApplied = useRef(false);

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

  const categoryById = useMemo(() => new Map(categories.map((category) => [category._id, category] as const)), [categories]);

  const getCategoryLevel = useCallback((category: Category) => {
    let level = 0;
    let parentKey = String(category.parent ?? '');
    const visited = new Set<string>([category._id]);
    while (parentKey && !visited.has(parentKey)) {
      visited.add(parentKey);
      const parent = categoryById.get(parentKey);
      if (!parent) break;
      level += 1;
      parentKey = String(parent.parent ?? '');
    }
    return level;
  }, [categoryById]);

  const getCategoryPath = useCallback((category: Category) => {
    const names = [category.name];
    let parentKey = String(category.parent ?? '');
    const visited = new Set<string>([category._id]);
    while (parentKey && !visited.has(parentKey)) {
      visited.add(parentKey);
      const parent = categoryById.get(parentKey);
      if (!parent) break;
      names.unshift(parent.name);
      parentKey = String(parent.parent ?? '');
    }
    return names.join(' / ');
  }, [categoryById]);

  const parentCategory = useMemo(
    () => (parentId ? categories.find((category) => category._id === parentId) ?? null : null),
    [categories, parentId],
  );

  const categoryLevels = useMemo(() => {
    const maxLevel = categories.reduce((max, category) => Math.max(max, getCategoryLevel(category)), 0);
    return Array.from({ length: Math.max(1, maxLevel + 1) }, (_, index) => index + 1);
  }, [categories, getCategoryLevel]);

  const parentOptions = useMemo(() => categories
    .filter((category) => getCategoryLevel(category) === selectedLevel - 1)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'fa')),
    [categories, getCategoryLevel, selectedLevel]);

  const visibleCategories = useMemo(() => (viewMode === 'levels'
    ? categories.filter((category) => getCategoryLevel(category) === selectedLevel)
    : categories.filter((category) => parentId
      ? String(category.parent ?? '') === parentId
      : !category.parent))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'fa')),
    [categories, getCategoryLevel, parentId, selectedLevel, viewMode]);

  useEffect(() => {
    if (viewMode !== 'levels' || loading) return;

    if (!initialParentApplied.current) {
      initialParentApplied.current = true;
      const initialParent = initialParentId ? categoryById.get(initialParentId) : null;
      if (initialParent) {
        const targetLevel = getCategoryLevel(initialParent) + 1;
        setSelectedLevel(targetLevel);
        setSelectedParents((current) => ({ ...current, [targetLevel]: initialParent._id }));
        return;
      }
    }

    // فقط برای سطحی که هنوز انتخابی ندارد، اولین والد معتبر را پیش‌فرض می‌کنیم.
    // انتخاب‌های قبلی سطوح دیگر دست‌نخورده باقی می‌مانند.
    if (!selectedParentId && parentOptions.length > 0) {
      setSelectedParents((current) => current[selectedLevel]
        ? current
        : { ...current, [selectedLevel]: parentOptions[0]._id });
    }
  }, [categoryById, getCategoryLevel, initialParentId, loading, parentOptions, selectedLevel, selectedParentId, viewMode]);

  const searchableCategories = useMemo(() => (
    viewMode === 'levels'
      ? categories.filter((category) => getCategoryLevel(category) > 0)
      : visibleCategories
  ), [categories, getCategoryLevel, viewMode, visibleCategories]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('fa');
    if (!query) return visibleCategories;

    return searchableCategories.filter((category) =>
      category.name.toLocaleLowerCase('fa').includes(query),
    );
  }, [searchQuery, searchableCategories, visibleCategories]);

  const activeCount = filteredCategories.filter((category) => category.isActive).length;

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
      ...(!editing ? { parent: viewMode === 'levels' ? selectedParentId || null : parentId } : {}),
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
            {viewMode !== 'levels' && parentCategory && <><span>/</span><span className="text-[#ff5a1f]">{parentCategory.name}</span></>}
          </div>
          <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">
            {viewMode === 'levels' ? 'مدیریت زیرگروه‌ها' : parentCategory ? 'زیر‌دسته‌های ' + parentCategory.name : 'مدیریت گروه‌ها'}
          </h1>
          <p className="mt-2 text-xs text-[#8d949e] dark:text-white/45">
            {viewMode === 'levels' ? 'دسته‌ها را بر اساس سطح ساختار بررسی کنید و محصولات هر دسته را جداگانه مدیریت کنید.' : parentCategory ? 'زیر‌دسته‌های این بخش را مدیریت کنید یا وارد سطح بعدی شوید.' : 'فقط گروه‌های اصلی بدون والد در این صفحه نمایش داده می‌شوند.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={viewMode === 'levels' && parentOptions.length === 0}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          افزودن {viewMode === 'levels' ? 'زیرگروه' : parentCategory ? 'زیر‌دسته' : 'گروه'}
        </button>
      </header>

      {viewMode === 'levels' && (
        <section className="rounded-2xl border border-[#e9ebef] bg-white p-4 dark:border-white/10 dark:bg-[#20242c]">
          <div className="flex flex-col gap-1">
            <h2 className="text-xs font-bold text-[#303740] dark:text-white">ساختار دسته‌بندی</h2>
            <p className="text-[10px] text-[#9299a3]">ابتدا سطح را انتخاب کنید، سپس والد همان سطح را مشخص کنید.</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {categoryLevels.map((level) => {
              const levelCount = categories.filter((category) => getCategoryLevel(category) === level).length;
              const isSelected = selectedLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedLevel(level)}
                  className={isSelected
                    ? 'flex min-w-[112px] items-center justify-between gap-3 rounded-xl border border-[#ff5a1f] bg-[#fff3ed] px-4 py-3 text-right dark:bg-[#ff5a1f]/10'
                    : 'flex min-w-[112px] items-center justify-between gap-3 rounded-xl border border-[#e7e9ed] bg-white px-4 py-3 text-right hover:border-[#ffb394] dark:border-white/10 dark:bg-[#1d222a]'}
                >
                  <span className={isSelected ? 'text-[11px] font-bold text-[#e94b12] dark:text-[#ff8c63]' : 'text-[11px] font-semibold text-[#68717d] dark:text-white/65'}>
                    سطح {level.toLocaleString('fa-IR')}
                  </span>
                  <span className={isSelected ? 'rounded-md bg-white px-2 py-1 text-[10px] font-bold text-[#e94b12] dark:bg-white/10 dark:text-[#ff8c63]' : 'rounded-md bg-[#f3f4f6] px-2 py-1 text-[10px] text-[#68717d] dark:bg-white/[0.07] dark:text-white/60'}>
                    {levelCount.toLocaleString('fa-IR')}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 rounded-xl bg-[#f7f8fa] px-3 py-3 text-[10px] leading-6 text-[#68717d] dark:bg-white/[0.035] dark:text-white/60">
            همه دسته‌های این سطح، بدون تفکیک والد، در جدول نمایش داده می‌شوند. مسیر هر دسته مشخص می‌کند زیرمجموعه کدام گروه است.
          </p>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e9ebef] bg-white p-4 dark:border-white/10 dark:bg-[#20242c]">
          <p className="text-[10px] text-[#9299a3]">تعداد این سطح</p>
          <strong className="mt-2 block text-2xl text-[#252a31] dark:text-white">{filteredCategories.length.toLocaleString('fa-IR')}</strong>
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
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-[#303740] dark:text-white">فهرست دسته‌بندی‌ها</h2>
            <p className="mt-1 text-[10px] text-[#9299a3]">نامک‌ها باید انگلیسی، معنادار و یکتا باشند.</p>
          </div>
          {parentCategory && (
            <Link href="/admin/groups" className="text-[10px] font-bold text-[#e94b12] hover:underline dark:text-[#ff8c63]">
              بازگشت به دسته‌بندی‌های اصلی
            </Link>
          )}
        </div>

        <div className="border-b border-[#edf0f3] px-5 py-3 dark:border-white/10">
          <div className="relative max-w-md">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={viewMode === 'levels' ? 'جستجو در همه زیرگروه‌ها...' : 'جستجو در نام گروه‌ها...'}
              aria-label="جستجو بر اساس نام دسته‌بندی"
              className="h-10 w-full rounded-xl border border-[#e7e9ed] bg-[#fafbfc] px-3 text-xs text-[#303740] outline-none transition focus:border-[#ff9b78] focus:bg-white dark:border-white/10 dark:bg-[#1d222a] dark:text-white dark:focus:bg-[#20242c]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#e94b12] hover:underline dark:text-[#ff8c63]"
              >
                پاک‌کردن
              </button>
            )}
          </div>
          {searchQuery.trim() && (
            <p className="mt-2 text-[10px] text-[#9299a3]">
              {filteredCategories.length.toLocaleString('fa-IR')} نتیجه از {searchableCategories.length.toLocaleString('fa-IR')} دسته‌بندی
            </p>
          )}
        </div>

        {error && <p className="m-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035]">
                {['عنوان دسته‌بندی', ...(viewMode === 'levels' ? ['سطح و مسیر والد'] : []), 'نامک (Slug)', 'زیر‌دسته‌ها', 'وضعیت', 'مدیریت محصولات', 'عملیات'].map((label) => (
                  <th key={label} className="border-b border-[#edf0f3] px-4 py-3 font-semibold dark:border-white/10">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 4 }).map((_, index) => (
                <tr key={index}>
                  {Array.from({ length: viewMode === 'levels' ? 7 : 6 }).map((__, cell) => (
                    <td key={cell} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="h-8 animate-pulse rounded-lg bg-[#eef0f3] dark:bg-white/[0.07]" />
                    </td>
                  ))}
                </tr>
              ))}
              {!loading && filteredCategories.map((category) => {
                const childCount = categories.filter((item) => String(item.parent ?? '') === category._id).length;
                return (
                  <tr key={category._id} className="text-[11px] hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]">
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <div className="font-bold text-[#343a43] dark:text-white/85">{category.name}</div>
                      {category.description && <p className="mt-1 max-w-xs truncate text-[9px] text-[#9299a3]">{category.description}</p>}
                    </td>
                    {viewMode === 'levels' && <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]"><span className="font-semibold text-[#e94b12] dark:text-[#ff8c63]">سطح {getCategoryLevel(category).toLocaleString('fa-IR')}</span><p className="mt-1 max-w-xs truncate text-[9px] text-[#9299a3]">{getCategoryPath(category)}</p></td>}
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
              {!loading && filteredCategories.length === 0 && (
                <tr>
                  <td colSpan={viewMode === 'levels' ? 7 : 6} className="px-4 py-14 text-center text-xs text-[#9299a3]">
                    {searchQuery.trim() ? 'دسته‌بندی‌ای با این نام پیدا نشد.' : 'در این بخش دسته‌بندی‌ای ثبت نشده است.'}
                  </td>
                </tr>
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
            {!editing && viewMode === 'levels' && <label className="mb-4 block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">گروه والد <span className="text-rose-500">*</span><select required value={selectedParentId} onChange={(event) => setSelectedParents((current) => ({ ...current, [selectedLevel]: event.target.value }))} className={inputClass}><option value="">انتخاب گروه والد</option>{parentOptions.map((category) => <option key={category._id} value={category._id}>{getCategoryPath(category)}</option>)}</select></label>}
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
