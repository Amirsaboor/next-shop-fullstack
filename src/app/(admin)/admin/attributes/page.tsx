'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Attribute = {
  _id: string;
  name: string;
  slug: string;
  values: string[];
  isActive: boolean;
  sortOrder: number;
};
type AttributeForm = { name: string; slug: string; values: string[] };
const empty: AttributeForm = { name: '', slug: '', values: [''] };
const input =
  'h-11 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';
const uniqueValues = (values: string[]) => [
  ...new Set(values.map((value) => value.trim()).filter(Boolean)),
];

export default function AttributesPage() {
  const request = useRequestClient();
  const showToast = useToast();
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [form, setForm] = useState<AttributeForm>(empty);
  const [editing, setEditing] = useState<Attribute | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<Attribute | null>(null);

  useEffect(() => setMounted(true), []);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<Attribute[]>({
        url: '/api/admin/attributes',
        errorTitle: 'دریافت ویژگی‌ها',
      });
      setAttributes(result?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت ویژگی‌ها ناموفق بود');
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
  function openEdit(attribute: Attribute) {
    setEditing(attribute);
    setForm({ name: attribute.name, slug: attribute.slug, values: [...attribute.values] });
    setError('');
  }
  function updateValue(index: number, value: string) {
    setForm((current) => ({
      ...current,
      values: current.values.map((item, i) => (i === index ? value : item)),
    }));
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const values = uniqueValues(form.values);
    if (!values.length) {
      setError('حداقل یک مقدار مستقل برای ویژگی وارد کنید.');
      showToast('warning', 'مقادیر ویژگی معتبر نیست', 'حداقل یک مقدار مستقل وارد کنید.');
      setSaving(false);
      return;
    }
    try {
      await request<Attribute>({
        method: editing ? 'patch' : 'post',
        url: editing ? '/api/admin/attributes/' + editing._id : '/api/admin/attributes',
        data: { ...form, values, ...(editing ? {} : { sortOrder: attributes.length + 1 }) },
        errorTitle: editing ? 'ویرایش ویژگی' : 'ثبت ویژگی',
        successMessage: editing ? 'ویژگی ویرایش شد' : 'ویژگی جدید ثبت شد',
      });
      setEditing(null);
      setForm(empty);
      showToast('success', editing ? 'ویژگی ویرایش شد' : 'ویژگی جدید ثبت شد');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره ویژگی ناموفق بود');
    } finally {
      setSaving(false);
    }
  }
  async function toggle(attribute: Attribute) {
    try {
      if (attribute.isActive)
        await request({
          method: 'delete',
          url: '/api/admin/attributes/' + attribute._id,
          errorTitle: 'غیرفعال‌سازی ویژگی',
          successMessage: 'ویژگی غیرفعال شد',
        });
      else
        await request({
          method: 'patch',
          url: '/api/admin/attributes/' + attribute._id,
          data: { isActive: true },
          errorTitle: 'فعال‌سازی ویژگی',
          successMessage: 'ویژگی فعال شد',
        });
      showToast('success', attribute.isActive ? 'ویژگی غیرفعال شد' : 'ویژگی فعال شد');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت ویژگی ناموفق بود');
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
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white text-[#202326] shadow-2xl dark:bg-[#20242c] dark:text-white"
      >
        <header className="flex items-center justify-between border-b border-[#edf0f3] p-5 dark:border-white/10">
          <div>
            <p className="text-[10px] text-[#9299a3]">مدیریت ویژگی‌ها</p>
            <h2 className="mt-1 text-base font-extrabold">ویرایش ویژگی و مقادیر</h2>
          </div>
          <button type="button" onClick={openCreate} className="text-2xl text-[#9299a3]">
            ×
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              نام ویژگی <span className="text-rose-500">*</span>
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
                className={input}
              />
            </label>
            <label className="space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              شناسه ویژگی <span className="text-rose-500">*</span>
              <input
                required
                minLength={2}
                pattern="[a-zA-Z0-9-]+"
                value={form.slug}
                onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))}
                className={input}
                
              />
            </label>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold">
                مقادیر مستقل <span className="text-rose-500">*</span>
              </h3>
              <p className="mt-1 text-[9px] text-[#9299a3]">
                هر ردیف یک مقدار جداگانه در دیتابیس است.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setForm((v) => ({ ...v, values: [...v.values, ''] }))}
              className="text-[10px] font-bold text-[#ff5a1f]"
            >
              <AppIcon name="plus" size={13} /> افزودن مقدار
            </button>
          </div>
          <div className="space-y-2">
            {form.values.map((value, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={value}
                  onChange={(e) => updateValue(index, e.target.value)}
                  className={input}
                  placeholder={'مقدار ' + (index + 1)}
                />
                <button
                  type="button"
                  disabled={form.values.length === 1}
                  onClick={() =>
                    setForm((v) => ({ ...v, values: v.values.filter((_, i) => i !== index) }))
                  }
                  className="w-11 shrink-0 rounded-xl border border-[#e7e9ed] text-rose-500 disabled:opacity-30 dark:border-white/10"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
        {error && <p className="mx-5 rounded-lg bg-rose-50 p-3 text-xs text-rose-600">{error}</p>}
        <footer className="flex justify-end gap-2 border-t border-[#edf0f3] p-5 dark:border-white/10">
          <button
            type="button"
            onClick={openCreate}
            className="h-10 rounded-xl border border-[#e7e9ed] px-4 text-xs dark:border-white/10"
          >
            انصراف
          </button>
          <button
            disabled={saving}
            className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
          </button>
        </footer>
      </form>
    </div>
  ) : null;

  return (
    <div dir="rtl" className="space-y-6">
      <header>
        <p className="mb-2 text-[11px] text-[#9299a3]">مدیریت محصولات / ویژگی‌ها</p>
        <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">
          ویژگی‌های محصولات
        </h1>
        <p className="mt-2 text-xs text-[#8d949e]">
          هر مقدار مستقل ذخیره می‌شود تا بعداً بتوان محصولات را بر اساس آن فیلتر کرد.
        </p>
      </header>
      <section className="rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]">
        <h2 className="mb-4 text-sm font-bold text-[#303740] dark:text-white">تعریف ویژگی جدید</h2>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">
              نام ویژگی <span className="text-rose-500">*</span>
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
                className={input}
                placeholder="حافظه رم"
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
                
                placeholder="ram"
              />
            </label>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-[10px] font-semibold text-[#68717d] dark:text-white/60">
                مقادیر مجاز (هر مقدار جداگانه) <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setForm((v) => ({ ...v, values: [...v.values, ''] }))}
                className="text-[10px] font-bold text-[#ff5a1f]"
              >
                + افزودن مقدار
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {form.values.map((value, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    required
                    value={value}
                    onChange={(e) => updateValue(index, e.target.value)}
                    className={input}
                    placeholder={index === 0 ? '۸ گیگابایت' : 'مقدار دیگر'}
                  />
                  <button
                    type="button"
                    disabled={form.values.length === 1}
                    onClick={() =>
                      setForm((v) => ({ ...v, values: v.values.filter((_, i) => i !== index) }))
                    }
                    className="w-10 rounded-xl border border-[#e7e9ed] text-rose-500 disabled:opacity-30 dark:border-white/10"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
          <button
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            <AppIcon name="plus" size={14} />
            {saving ? 'در حال ثبت...' : 'ثبت ویژگی'}
          </button>
        </form>
        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[minmax(170px,1.15fr)_minmax(105px,.65fr)_minmax(0,2fr)_minmax(210px,auto)] items-center gap-4 border-b border-[#edf0f3] bg-[#f7f8fa] px-5 py-3 text-[10px] font-semibold text-[#9299a3] dark:border-white/10 dark:bg-white/[0.03]">
              <span>نام و شناسه</span>
              <span>وضعیت</span>
              <span>مقادیر</span>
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
            ) : attributes.length === 0 ? (
              <p className="p-12 text-center text-xs text-[#9299a3]">
                هنوز ویژگی‌ای تعریف نشده است.
              </p>
            ) : (
              <div className="divide-y divide-[#edf0f3] dark:divide-white/[0.06]">
                {attributes.map((attribute) => (
                  <div
                    key={attribute._id}
                    className="grid grid-cols-[minmax(170px,1.15fr)_minmax(105px,.65fr)_minmax(0,2fr)_minmax(210px,auto)] items-center gap-4 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#303740] dark:text-white">
                        {attribute.name}
                      </p>
                      <p className="mt-1 truncate font-mono text-[10px] text-[#9299a3]" >
                        {attribute.slug}
                      </p>
                    </div>
                    <div>
                      <span
                        className={
                          attribute.isActive
                            ? 'inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'inline-flex rounded-full bg-[#f1f2f4] px-2.5 py-1 text-[10px] font-semibold text-[#777f89] dark:bg-white/[0.07] dark:text-white/60'
                        }
                      >
                        {attribute.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p
                        className="truncate text-[10px] text-[#68717d] dark:text-white/65"
                        title={attribute.values.join('، ')}
                      >
                        {attribute.values.join('، ') || 'بدون مقدار'}
                      </p>
                      <p className="mt-1 text-[9px] text-[#9299a3]">
                        {attribute.values.length} مقدار
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpanded(attribute)}
                        className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10"
                      >
                        مشاهده
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(attribute)}
                        className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10"
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggle(attribute)}
                        className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] dark:border-white/10"
                      >
                        {attribute.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      {expanded && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/55 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setExpanded(null);
          }}
        >
          <div
            dir="rtl"
            className="w-full max-w-lg rounded-2xl bg-white p-5 text-[#202326] shadow-2xl dark:bg-[#20242c] dark:text-white"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold">{expanded.name}</h2>
                <p  className="mt-1 font-mono text-[10px] text-[#9299a3]">
                  {expanded.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                className="text-2xl text-[#9299a3]"
              >
                ×
              </button>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {expanded.values.map((value) => (
                <span
                  key={value}
                  className="rounded-lg bg-[#f1f2f4] px-3 py-2 text-[10px] dark:bg-white/[0.07]"
                >
                  {value}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {mounted && modal && createPortal(modal, document.body)}
    </div>
  );
}
