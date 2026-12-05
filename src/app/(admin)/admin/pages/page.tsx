'use client';

import AppIcon from '@/components/ui/AppIcon';
import { createPortal } from 'react-dom';
import { useRequestClient } from '@/hooks/use-request-client';
import StaticPageEditor from '@/modules/pages/components/static-page-editor';
import type { JSONContent } from '@tiptap/core';
import { useCallback, useEffect, useState, type FormEvent } from 'react';

type PageStatus = 'draft' | 'published';

type StaticPage = {
  _id: string;
  title: string;
  slug: string;
  seoDescription: string;
  content: JSONContent;
  status: PageStatus;
  publishedAt: string | null;
  updatedAt: string;
};

type PageForm = {
  title: string;
  slug: string;
  seoDescription: string;
  status: PageStatus;
};

const emptyForm: PageForm = {
  title: '',
  slug: '',
  seoDescription: '',
  status: 'draft',
};

const emptyContent: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

const inputClass =
  'h-11 w-full rounded-xl border border-[#e5e0d7] bg-white px-3 text-xs text-[#252a2d] outline-none transition placeholder:text-[#b0aca3] focus:border-[#ff9b78] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white dark:placeholder:text-white/25';

const fieldClass = 'block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/60';

const numberFormat = new Intl.NumberFormat('fa-IR');

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function StaticPagesPage() {
  const request = useRequestClient();
  const [pages, setPages] = useState<StaticPage[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | PageStatus>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [form, setForm] = useState<PageForm>(emptyForm);
  const [content, setContent] = useState<JSONContent>(emptyContent);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingPageId, setLoadingPageId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadPages = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (appliedSearch) params.set('q', appliedSearch);

    try {
      const query = params.toString();
      const result = await request<StaticPage[]>({
        url: '/api/admin/pages' + (query ? '?' + query : ''),
        errorTitle: 'دریافت صفحات ثابت',
      });
      setPages(result?.data ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت صفحات ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, request, statusFilter]);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    void loadPages();
  }, [loadPages]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setContent(emptyContent);
    setError('');
    setModalOpen(true);
  }

  async function openEdit(id: string) {
    setLoadingPageId(id);
    setError('');

    try {
      const result = await request<StaticPage>({
        url: '/api/admin/pages/' + id,
        errorTitle: 'دریافت جزئیات صفحه',
      });

      if (!result?.data) throw new Error('اطلاعات صفحه دریافت نشد.');

      setEditingId(id);
      setForm({
        title: result.data.title,
        slug: result.data.slug,
        seoDescription: result.data.seoDescription ?? '',
        status: result.data.status,
      });
      setContent(result.data.content ?? emptyContent);
      setModalOpen(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت صفحه ناموفق بود.');
    } finally {
      setLoadingPageId(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError('');

    try {
      const result = await request<StaticPage>({
        method: editingId ? 'patch' : 'post',
        url: editingId ? '/api/admin/pages/' + editingId : '/api/admin/pages',
        data: { ...form, slug: form.slug.trim().toLowerCase(), content },
        errorTitle: editingId ? 'ویرایش صفحه ثابت' : 'ایجاد صفحه ثابت',
        successMessage: editingId ? 'صفحه با موفقیت ویرایش شد.' : 'صفحه جدید ایجاد شد.',
      });

      if (!result?.success) throw new Error('ذخیره صفحه توسط سرور تأیید نشد.');

      setModalOpen(false);
      await loadPages();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره صفحه ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(page: StaticPage) {
    if (busyId) return;
    setBusyId(page._id);

    try {
      const nextStatus: PageStatus = page.status === 'published' ? 'draft' : 'published';
      const result = await request<StaticPage>({
        method: 'patch',
        url: '/api/admin/pages/' + page._id,
        data: { status: nextStatus },
        errorTitle: 'تغییر وضعیت صفحه',
        successMessage: nextStatus === 'published' ? 'صفحه منتشر شد.' : 'صفحه به پیش‌نویس برگشت.',
      });

      if (!result?.success) throw new Error('تغییر وضعیت توسط سرور تأیید نشد.');
      await loadPages();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت صفحه ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  }

  async function deletePage(page: StaticPage) {
    if (busyId || !window.confirm(`صفحه «${page.title}» حذف شود؟ این عملیات قابل بازگشت نیست.`)) return;

    setBusyId(page._id);
    setError('');

    try {
      const result = await request({
        method: 'delete',
        url: '/api/admin/pages/' + page._id,
        errorTitle: 'حذف صفحه ثابت',
        successMessage: 'صفحه حذف شد.',
      });

      if (!result?.success) throw new Error('حذف صفحه توسط سرور تأیید نشد.');
      await loadPages();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'حذف صفحه ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
  }

  const publishedCount = pages.filter((page) => page.status === 'published').length;
  const draftCount = pages.filter((page) => page.status === 'draft').length;

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <p className="text-[10px] font-semibold text-[#ff5a1f]">محتوای فروشگاه / صفحات</p>
          <h1 className="mt-2 text-2xl font-black text-[#202326] dark:text-white">مدیریت صفحات ثابت</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-[#85877f] dark:text-white/45">
            صفحاتی مانند درباره ما، تماس با ما، قوانین و حریم خصوصی را ایجاد و منتشر کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white transition hover:bg-[#ed4d16]"
        >
          <AppIcon name="plus" size={15} />
          صفحه جدید
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] text-[#85877f] dark:text-white/45">تعداد نتایج</p>
          <strong className="mt-2 block text-2xl font-black tabular-nums">{numberFormat.format(pages.length)}</strong>
        </article>
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] text-[#85877f] dark:text-white/45">منتشرشده در نتایج فعلی</p>
          <strong className="mt-2 block text-2xl font-black tabular-nums text-emerald-600">{numberFormat.format(publishedCount)}</strong>
        </article>
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] text-[#85877f] dark:text-white/45">پیش‌نویس در نتایج فعلی</p>
          <strong className="mt-2 block text-2xl font-black tabular-nums">{numberFormat.format(draftCount)}</strong>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]">
        <div className="flex flex-col gap-3 border-b border-[#eeeae2] px-5 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">فهرست صفحات</h2>
            <p className="mt-1 text-[10px] text-[#929087]">وضعیت انتشار و آخرین زمان ویرایش هر صفحه</p>
          </div>
          <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="page-search">جستجوی عنوان صفحه</label>
            <input
              id="page-search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="جستجوی عنوان..."
              className={inputClass + ' sm:w-52'}
            />
            <label className="sr-only" htmlFor="page-status">فیلتر وضعیت</label>
            <select
              id="page-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'all' | PageStatus)}
              className={inputClass + ' sm:w-36'}
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="published">منتشرشده</option>
              <option value="draft">پیش‌نویس</option>
            </select>
            <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e5e0d7] px-4 text-[10px] font-bold transition hover:bg-[#f5f3ed] dark:border-white/10 dark:hover:bg-white/[0.06]">
              <AppIcon name="search" size={14} />
              جستجو
            </button>
          </form>
        </div>

        {error && !modalOpen && (
          <p role="alert" className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-16 animate-pulse rounded-xl bg-[#f1efe9] dark:bg-white/[0.04]" />
            ))}
          </div>
        ) : pages.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <AppIcon name="file" size={30} className="mx-auto text-[#aaa69c]" />
            <h3 className="mt-4 text-sm font-bold text-[#303438] dark:text-white">صفحه‌ای پیدا نشد</h3>
            <p className="mt-2 text-[10px] text-[#929087]">برای شروع، اولین صفحه ثابت فروشگاه را ایجاد کنید.</p>
            <button type="button" onClick={openCreate} className="mt-4 text-xs font-bold text-[#ff5a1f]">ایجاد اولین صفحه</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-[#eeeae2] bg-[#f7f5f0] text-[10px] font-bold text-[#77766f] dark:border-white/10 dark:bg-white/[0.025] dark:text-white/55">
                  <th className="px-5 py-4">صفحه</th>
                  <th className="px-4 py-4">وضعیت</th>
                  <th className="px-4 py-4">آدرس صفحه</th>
                  <th className="px-4 py-4">آخرین ویرایش</th>
                  <th className="px-5 py-4 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
                {pages.map((page) => (
                  <tr key={page._id} className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.025]">
                    <td className="px-5 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f3f0e9] text-[#77766f] dark:bg-white/[0.06] dark:text-white/60">
                          <AppIcon name="file" size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#252a2d] dark:text-white">{page.title}</p>
                          <p className="mt-1 truncate font-mono text-[9px] text-[#929087]" dir="ltr">/{page.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={page.status === 'published'
                        ? 'inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'}>
                        {page.status === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {page.status === 'published' ? (
                        <a
                          href={`/pages/${encodeURIComponent(page.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                          className="inline-flex max-w-[260px] items-center gap-2 truncate font-mono text-[10px] text-[#e95725] underline-offset-4 hover:underline"
                          title="باز کردن صفحه در تب جدید"
                        >
                          /pages/{page.slug}
                          <AppIcon name="external-link" size={12} />
                        </a>
                      ) : (
                        <span dir="ltr" className="font-mono text-[10px] text-[#aaa69c]">/pages/{page.slug}</span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-[10px] tabular-nums text-[#77766f] dark:text-white/55">
                      {formatDate(page.updatedAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" disabled={busyId !== null || loadingPageId !== null} onClick={() => void openEdit(page._id)} className="h-8 rounded-lg border border-[#e5e0d7] px-3 text-[10px] font-bold transition hover:border-[#ffb69c] hover:text-[#ff5a1f] disabled:opacity-40 dark:border-white/10">
                          {loadingPageId === page._id ? 'در حال دریافت...' : 'ویرایش'}
                        </button>
                        <button type="button" disabled={busyId !== null || loadingPageId !== null} onClick={() => void changeStatus(page)} className="h-8 rounded-lg bg-[#f3f0e9] px-3 text-[10px] font-bold transition hover:bg-[#ebe6dc] disabled:opacity-40 dark:bg-white/[0.06] dark:hover:bg-white/10">
                          {busyId === page._id ? 'در حال انجام...' : page.status === 'published' ? 'پیش‌نویس' : 'انتشار'}
                        </button>
                        <button type="button" disabled={busyId !== null || loadingPageId !== null} onClick={() => void deletePage(page)} className="h-8 rounded-lg border border-rose-200 px-3 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/20 dark:hover:bg-rose-500/10">
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && portalReady && createPortal(
                <div
                  className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-[#111416]/70 p-3 backdrop-blur-[2px] sm:p-6"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget && !saving) setModalOpen(false);
                  }}
                >
                  <form onSubmit={submit} dir="rtl" className="my-auto w-full max-w-5xl overflow-hidden rounded-[22px] border border-[#e7e2d9] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:border-white/10 dark:bg-[#1b2021] dark:text-white">
                    <header className="flex items-start justify-between gap-4 border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10 sm:px-6">
                      <div>
                        <p className="text-[10px] font-bold text-[#ff5a1f]">مدیریت محتوای فروشگاه</p>
                        <h2 className="mt-1 text-lg font-black">{editingId ? 'ویرایش صفحه ثابت' : 'ایجاد صفحه ثابت'}</h2>
                        <p className="mt-1 text-[10px] text-[#929087]">اطلاعات صفحه و محتوای قابل انتشار را مدیریت کنید.</p>
                      </div>
                      <button type="button" disabled={saving} onClick={() => setModalOpen(false)} aria-label="بستن فرم" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#85877f] transition hover:bg-[#efede8] disabled:opacity-40 dark:hover:bg-white/[0.06]">
                        <AppIcon name="close" size={17} />
                      </button>
                    </header>
        
                    <div className="max-h-[calc(100vh-190px)] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className={fieldClass}>
                          عنوان صفحه
                          <input required minLength={2} maxLength={150} value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} placeholder="مثلاً درباره ما" className={inputClass} />
                        </label>
                        <label className={fieldClass}>
                          نامک انگلیسی (Slug)
                          <input required minLength={2} maxLength={160} pattern="[a-zA-Z0-9-]+" value={form.slug} onChange={(event) => setForm((value) => ({ ...value, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') }))} placeholder="about-us" className={inputClass} dir="ltr" />
                        </label>
                        <label className={fieldClass + ' sm:col-span-2'}>
                          توضیحات SEO
                          <textarea rows={2} maxLength={320} value={form.seoDescription} onChange={(event) => setForm((value) => ({ ...value, seoDescription: event.target.value }))} placeholder="توضیح کوتاه برای نمایش در نتایج موتورهای جستجو..." className={inputClass + ' h-auto py-3'} />
                          <span className="text-left text-[9px] font-normal text-[#aaa69c]" dir="ltr">{form.seoDescription.length}/320</span>
                        </label>
                        <label className={fieldClass}>
                          وضعیت صفحه
                          <select value={form.status} onChange={(event) => setForm((value) => ({ ...value, status: event.target.value as PageStatus }))} className={inputClass}>
                            <option value="draft">پیش‌نویس</option>
                            <option value="published">منتشرشده</option>
                          </select>
                        </label>
                      </div>
        
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div>
                            <h3 className="text-xs font-extrabold">محتوای صفحه</h3>
                            <p className="mt-1 text-[10px] text-[#929087]">متن، تیتر، لینک، تصویر، فهرست و جدول را از نوار ابزار اضافه کنید.</p>
                          </div>
                          <span className="rounded-lg bg-[#f1eee8] px-2.5 py-1.5 text-[9px] text-[#77766f] dark:bg-white/[0.06] dark:text-white/50">ویرایشگر غنی</span>
                        </div>
                        <StaticPageEditor content={content} onChange={setContent} />
                      </div>
        
                      {error && (
                        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>
                      )}
                    </div>
        
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025] sm:px-6">
                      <p className="text-[9px] text-[#929087]">با ذخیره صفحه، محتوای ویرایشگر نیز ثبت می‌شود.</p>
                      <div className="flex gap-2">
                        <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-[#ded9cf] px-4 text-xs disabled:opacity-50 dark:border-white/10">انصراف</button>
                        <button type="submit" disabled={saving} className="inline-flex h-10 min-w-32 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">
                          {saving ? 'در حال ذخیره...' : 'ذخیره صفحه'}
                        </button>
                      </div>
                    </footer>
                  </form>
                </div>
        , document.body
      )}
    </div>
  );
}
