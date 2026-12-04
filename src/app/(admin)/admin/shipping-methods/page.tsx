'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useAdminToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';

type ShippingMethod = { _id: string; name: string; code: string; description: string; price: number; estimatedMinDays: number; estimatedMaxDays: number; sortOrder: number; isActive: boolean };
type ShippingForm = { name: string; code: string; description: string; price: string; estimatedMinDays: string; estimatedMaxDays: string; sortOrder: string; isActive: boolean };
const empty: ShippingForm = { name: '', code: '', description: '', price: '0', estimatedMinDays: '2', estimatedMaxDays: '4', sortOrder: '0', isActive: true };
const input = 'h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';
const field = 'block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55';
const nf = new Intl.NumberFormat('fa-IR');
const money = (value: number) => nf.format(value) + ' تومان';

export default function ShippingMethodsPage() {
  const request = useRequestClient();
  const showToast = useAdminToast();
  const [methods, setMethods] = useState<ShippingMethod[]>([]);
  const [form, setForm] = useState<ShippingForm>(empty);
  const [editing, setEditing] = useState<ShippingMethod | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await request<ShippingMethod[]>({ url: '/api/admin/shipping-methods', errorTitle: 'دریافت روش‌های ارسال' });
      setMethods(response?.data ?? []);
      setError('');
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'دریافت روش‌های ارسال ناموفق بود.';
      setError(message);
      showToast('error', 'دریافت روش‌های ارسال ناموفق بود', message);
    } finally { setLoading(false); }
  }, [request, showToast]);
  useEffect(() => { void load(); }, [load]);

  function openCreate() { setEditing(null); setForm(empty); setError(''); setModalOpen(true); }
  function openEdit(method: ShippingMethod) {
    setEditing(method);
    setForm({ name: method.name, code: method.code, description: method.description ?? '', price: String(method.price), estimatedMinDays: String(method.estimatedMinDays), estimatedMaxDays: String(method.estimatedMaxDays), sortOrder: String(method.sortOrder), isActive: method.isActive });
    setError('');
    setModalOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const minDays = Number(form.estimatedMinDays), maxDays = Number(form.estimatedMaxDays), price = Number(form.price);
    if (!Number.isSafeInteger(price) || price < 0) { setError('هزینه ارسال باید یک عدد صحیح و غیرمنفی باشد.'); return; }
    if (!Number.isInteger(minDays) || !Number.isInteger(maxDays) || minDays < 1 || maxDays < minDays) { setError('بازه زمان تحویل معتبر نیست.'); return; }
    setSaving(true); setError('');
    try {
      const response = await request<ShippingMethod>({
        method: editing ? 'put' : 'post',
        url: editing ? '/api/admin/shipping-methods/' + editing._id : '/api/admin/shipping-methods',
        data: { name: form.name, code: form.code.toLowerCase().trim(), description: form.description, price, estimatedMinDays: minDays, estimatedMaxDays: maxDays, sortOrder: Number(form.sortOrder) || 0, isActive: form.isActive },
        errorTitle: editing ? 'ویرایش روش ارسال' : 'ثبت روش ارسال',
      });
      if (!response?.success) throw new Error('سرور ذخیره روش ارسال را تأیید نکرد.');
      setModalOpen(false);
      showToast('success', editing ? 'روش ارسال ویرایش شد' : 'روش ارسال اضافه شد');
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'ذخیره روش ارسال ناموفق بود.';
      setError(message);
      showToast('error', 'ذخیره روش ارسال ناموفق بود', message);
    } finally { setSaving(false); }
  }

  async function toggle(method: ShippingMethod) {
    if (busyId) return;
    setBusyId(method._id);
    try {
      const response = await request({ method: 'patch', url: '/api/admin/shipping-methods/' + method._id, data: { isActive: !method.isActive }, errorTitle: 'تغییر وضعیت روش ارسال' });
      if (!response?.success) throw new Error('سرور تغییر وضعیت روش ارسال را تأیید نکرد.');
      showToast('success', method.isActive ? 'روش ارسال غیرفعال شد' : 'روش ارسال فعال شد');
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'تغییر وضعیت روش ارسال ناموفق بود.';
      showToast('error', 'تغییر وضعیت ناموفق بود', message);
    } finally { setBusyId(null); }
  }

  const modal = mounted && modalOpen ? createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
      <form onSubmit={submit} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[24px] border border-[#e7e2d9] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:border-white/10 dark:bg-[#1b2021] dark:text-white">
        <header className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-bold text-[#ff5a1f]">تنظیمات ارسال سفارش</p><h2 className="mt-1 text-lg font-black">{editing ? 'ویرایش روش ارسال' : 'افزودن روش ارسال'}</h2><p className="mt-1 text-[10px] text-[#92938b]">قیمت و زمان تخمینی در سفارش ذخیره می‌شوند تا تغییرات آینده روی سفارش‌های قبلی اثر نگذارد.</p></header>
        <div className="grid gap-4 px-5 py-6 sm:grid-cols-2">
          <label className={field}>نام روش ارسال<input required minLength={2} value={form.name} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} placeholder="مثلاً پست پیشتاز" className={input}/></label>
          <label className={field}>کد یکتا<input required pattern="[a-z0-9_-]+" value={form.code} onChange={(event) => setForm((value) => ({ ...value, code: event.target.value.toLowerCase().replace(/\s+/g, '-') }))} placeholder="post-express" className={input} dir="ltr"/></label>
          <label className={field}>هزینه ارسال (تومان)<input required type="number" min="0" step="1" value={form.price} onChange={(event) => setForm((value) => ({ ...value, price: event.target.value }))} className={input} dir="ltr"/></label>
          <label className={field}>اولویت نمایش<input type="number" min="0" step="1" value={form.sortOrder} onChange={(event) => setForm((value) => ({ ...value, sortOrder: event.target.value }))} className={input} dir="ltr"/></label>
          <label className={field}>حداقل زمان تحویل (روز)<input required type="number" min="1" max="90" value={form.estimatedMinDays} onChange={(event) => setForm((value) => ({ ...value, estimatedMinDays: event.target.value }))} className={input} dir="ltr"/></label>
          <label className={field}>حداکثر زمان تحویل (روز)<input required type="number" min="1" max="90" value={form.estimatedMaxDays} onChange={(event) => setForm((value) => ({ ...value, estimatedMaxDays: event.target.value }))} className={input} dir="ltr"/></label>
          <label className={field + ' sm:col-span-2'}>توضیحات<textarea rows={3} maxLength={500} value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} className={input + ' h-auto py-3'} placeholder="توضیحات یا شرایط ارسال..."/></label>
          <label className="flex items-center gap-2 text-[10px] font-semibold text-[#77766f] dark:text-white/60 sm:col-span-2"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((value) => ({ ...value, isActive: event.target.checked }))} className="h-4 w-4 accent-[#ff5a1f]"/>این روش در زمان ثبت سفارش قابل انتخاب باشد</label>
          {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs disabled:opacity-50 dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ذخیره روش ارسال'}</button></footer>
      </form>
    </div>,
    document.body,
  ) : null;

  const activeCount = methods.filter((method) => method.isActive).length;
  return <div dir="rtl" className="space-y-6">
    <header className="flex flex-col gap-4 border-b border-[#e4dfd5] pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-semibold text-[#ff5a1f]">تنظیمات فروشگاه / ارسال</p><h1 className="mt-2 text-2xl font-black text-[#202326] dark:text-white">روش‌های ارسال</h1><p className="mt-2 text-xs text-[#85877f] dark:text-white/45">هزینه و بازه تقریبی تحویل هر سرویس را تعریف کنید. سفارش‌ها نسخه‌ای از قیمت و زمان انتخاب‌شده را نگه می‌دارند.</p></div><div className="flex gap-2"><button type="button" disabled={loading} onClick={() => void load()} className="h-10 rounded-xl border border-[#ded9cf] bg-white px-4 text-[10px] font-bold disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04]"><AppIcon name="activity" size={14}/> بروزرسانی</button><button type="button" disabled={saving || busyId !== null} onClick={openCreate} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-[10px] font-bold text-white"><AppIcon name="plus" size={14}/> روش ارسال جدید</button></div></header>
    <div className="grid gap-3 sm:grid-cols-3"><article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">کل روش‌ها</p><b className="mt-2 block text-2xl">{nf.format(methods.length)}</b></article><article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">فعال</p><b className="mt-2 block text-2xl text-emerald-600">{nf.format(activeCount)}</b></article><article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">غیرفعال</p><b className="mt-2 block text-2xl">{nf.format(methods.length - activeCount)}</b></article></div>
    {error && !modalOpen && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
    <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#eeeae2] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-extrabold">فهرست روش‌های ارسال</h2><p className="mt-1 text-[10px] text-[#92938b]">برای هر روش، قیمت ثابت و زمان تحویل جداگانه تعریف می‌شود.</p></div>
      {loading ? <div className="space-y-3 p-5">{[1,2,3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-[#f2f1ed] dark:bg-white/[0.04]"/>)}</div> : methods.length === 0 ? <div className="px-6 py-16 text-center"><AppIcon name="truck" size={28} className="mx-auto text-[#aaa69c]"/><h3 className="mt-4 text-sm font-bold">روش ارسالی تعریف نشده است</h3><p className="mt-2 text-[10px] text-[#92938b]">مثلاً پیک، پست، پست پیشتاز یا تیپاکس را اضافه کنید.</p><button type="button" disabled={saving||busyId!==null} onClick={openCreate} className="mt-4 text-xs font-bold text-[#ff5a1f]">افزودن اولین روش ارسال</button></div> : <div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
        {methods.map((method) => <article key={method._id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex min-w-0 items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f3f0e9] text-[#515956] dark:bg-white/[0.06] dark:text-white/60"><AppIcon name="truck" size={19}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-extrabold">{method.name}</h3><span className="rounded-md bg-[#f3f1ec] px-2 py-1 font-mono text-[9px] text-[#77766f] dark:bg-white/[0.07] dark:text-white/50">{method.code}</span><span className={method.isActive ? 'rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'rounded-full bg-[#f0efec] px-2 py-1 text-[9px] font-bold text-[#77766f] dark:bg-white/[0.07]'}>{method.isActive ? 'فعال' : 'غیرفعال'}</span></div><p className="mt-2 text-[10px] text-[#85877f]">{method.description || 'بدون توضیحات'}</p><p className="mt-2 text-[10px] text-[#85877f]">زمان تقریبی: {nf.format(method.estimatedMinDays)} تا {nf.format(method.estimatedMaxDays)} روز · اولویت نمایش: {nf.format(method.sortOrder)}</p></div></div><div className="flex items-center justify-between gap-4 sm:justify-end"><b className="text-sm font-black text-[#ff5a1f]">{money(method.price)}</b><div className="flex gap-2"><button type="button" disabled={saving || busyId !== null} onClick={() => openEdit(method)} className="h-9 rounded-lg border border-[#e5e0d7] px-3 text-[9px] font-bold disabled:opacity-40 dark:border-white/10">ویرایش</button><button type="button" disabled={saving || busyId !== null} onClick={() => void toggle(method)} className="h-9 rounded-lg bg-[#f3f0e9] px-3 text-[9px] font-bold disabled:opacity-40 dark:bg-white/[0.06]">{busyId === method._id ? 'در حال تغییر...' : method.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button></div></div></article>)}
      </div>}
    </section>
    {modal}
  </div>;
}
