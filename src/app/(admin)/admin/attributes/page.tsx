'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';

type Attribute = { _id: string; name: string; slug: string; values: string[]; isActive: boolean; sortOrder: number };
const fieldClass = 'h-11 w-full rounded-xl border border-[#e5e7eb] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';

export default function AttributesPage() {
  const request = useRequestClient();
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [values, setValues] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<Attribute[]>({ url: '/api/admin/attributes', errorTitle: 'دریافت ویژگی‌ها' });
      setAttributes(result?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت ویژگی‌ها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  async function createAttribute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const valueList = [...new Set(values.split(',').map((item) => item.trim()).filter(Boolean))];
      await request<Attribute>({ method: 'post', url: '/api/admin/attributes', data: { name: name.trim(), slug: slug.trim(), values: valueList, sortOrder: attributes.length + 1 }, errorTitle: 'ثبت ویژگی' });
      setName('');
      setSlug('');
      setValues('');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ثبت ویژگی ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAttribute(attribute: Attribute) {
    try {
      if (attribute.isActive) {
        await request({ method: 'delete', url: '/api/admin/attributes/' + attribute._id, errorTitle: 'غیرفعال‌سازی ویژگی' });
      } else {
        await request({ method: 'patch', url: '/api/admin/attributes/' + attribute._id, data: { isActive: true }, errorTitle: 'فعال‌سازی ویژگی' });
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت ویژگی ناموفق بود');
    }
  }

  return <div dir="rtl" className="space-y-6">
    <header>
      <p className="mb-2 text-[11px] text-[#9299a3]">مدیریت محصولات / ویژگی‌ها</p>
      <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">ویژگی‌های محصولات</h1>
      <p className="mt-2 text-xs text-[#8d949e]">ویژگی و مقادیر مجاز آن را تعریف کنید؛ مثل حافظه رم با مقادیر ۸ و ۱۶ گیگابایت.</p>
    </header>

    <section className="rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]">
      <h2 className="mb-4 text-sm font-bold text-[#303740] dark:text-white">تعریف ویژگی جدید</h2>
      <form onSubmit={createAttribute} className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">نام ویژگی
          <input required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} placeholder="حافظه رم" />
        </label>
        <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">شناسه انگلیسی (Slug)
          <input required minLength={2} pattern="[a-zA-Z0-9-]+" value={slug} onChange={(e) => setSlug(e.target.value)} className={fieldClass} dir="ltr" placeholder="ram" />
        </label>
        <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60 sm:col-span-2">مقادیر مجاز (با ویرگول جدا کنید)
          <input required value={values} onChange={(e) => setValues(e.target.value)} className={fieldClass} placeholder="۸ گیگابایت، ۱۶ گیگابایت، ۳۲ گیگابایت" />
        </label>
        <div className="sm:col-span-2"><button disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"><AppIcon name="plus" size={14} />{saving ? 'در حال ثبت...' : 'ثبت ویژگی'}</button></div>
      </form>
      {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
    </section>

    <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
      <div className="flex items-center justify-between border-b border-[#edf0f3] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-bold text-[#303740] dark:text-white">فهرست ویژگی‌ها</h2><span className="text-[10px] text-[#9299a3]">{attributes.length} ویژگی</span></div>
      {loading ? <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-[#f0f1f3] dark:bg-white/[0.05]" />)}</div>
        : attributes.length === 0 ? <p className="p-12 text-center text-xs text-[#9299a3]">هنوز ویژگی‌ای تعریف نشده است.</p>
        : <div className="divide-y divide-[#edf0f3] dark:divide-white/[0.06]">{attributes.map((attribute) => <div key={attribute._id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-xs font-bold text-[#303740] dark:text-white">{attribute.name}</p><p className="mt-1 text-[10px] text-[#9299a3]">{attribute.values.join('، ')}</p></div><div className="flex shrink-0 items-center gap-3"><span className={attribute.isActive ? 'text-[10px] text-emerald-600' : 'text-[10px] text-[#9299a3]'}>{attribute.isActive ? 'فعال' : 'غیرفعال'}</span><button type="button" onClick={() => void toggleAttribute(attribute)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 text-[10px] font-semibold text-[#68717d] hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/65">{attribute.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button></div></div>)}</div>}
    </section>
  </div>;
}
