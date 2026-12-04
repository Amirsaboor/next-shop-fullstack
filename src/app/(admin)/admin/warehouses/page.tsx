'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Warehouse = {
  _id: string;
  name: string;
  code: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  phone: string;
  priority: number;
  isActive: boolean;
};

type WarehouseForm = Omit<Warehouse, '_id' | 'isActive'>;
const emptyForm: WarehouseForm = {
  name: '', code: '', province: '', city: '', address: '',
  postalCode: '', phone: '', priority: 0,
};
const inputClass = 'h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition placeholder:text-[#a7a49e] focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white dark:placeholder:text-white/25';

export default function WarehousesPage() {
  const request = useRequestClient();
  const showToast = useToast();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [form, setForm] = useState<WarehouseForm>(emptyForm);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);

  const loadWarehouses = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<Warehouse[]>({ url: '/api/admin/warehouses', errorTitle: 'دریافت انبارها' });
      setWarehouses(result?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت انبارها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadWarehouses(); }, [loadWarehouses]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  function openEdit(warehouse: Warehouse) {
    setEditing(warehouse);
    setForm({
      name: warehouse.name, code: warehouse.code, province: warehouse.province,
      city: warehouse.city, address: warehouse.address, postalCode: warehouse.postalCode ?? '',
      phone: warehouse.phone ?? '', priority: warehouse.priority ?? 0,
    });
    setError('');
    setModalOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await request<Warehouse>({
        method: editing ? 'patch' : 'post',
        url: editing ? '/api/admin/warehouses/' + editing._id : '/api/admin/warehouses',
        data: form,
        errorTitle: editing ? 'ویرایش انبار' : 'ثبت انبار',
        successMessage: editing ? 'اطلاعات انبار ویرایش شد' : 'انبار جدید ثبت شد',
      });
      setModalOpen(false);
      showToast('success', editing ? 'اطلاعات انبار ویرایش شد' : 'انبار جدید ثبت شد');
      await loadWarehouses();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره اطلاعات انبار ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(warehouse: Warehouse) {
    setError('');
    try {
      if (warehouse.isActive) {
        await request({ method: 'delete', url: '/api/admin/warehouses/' + warehouse._id, errorTitle: 'غیرفعال‌سازی انبار', successMessage: 'انبار غیرفعال شد' });
      } else {
        await request({ method: 'patch', url: '/api/admin/warehouses/' + warehouse._id, data: { isActive: true }, errorTitle: 'فعال‌سازی انبار', successMessage: 'انبار فعال شد' });
      }
      showToast('success', warehouse.isActive ? 'انبار غیرفعال شد' : 'انبار فعال شد');
      await loadWarehouses();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت انبار ناموفق بود');
    }
  }

  const activeCount = warehouses.filter((warehouse) => warehouse.isActive).length;
  const provincesCount = new Set(warehouses.map((warehouse) => warehouse.province.trim())).size;

  return (
    <div dir="rtl" className="space-y-7">
      <header className="relative overflow-hidden rounded-[26px] border border-[#e7e1d7] bg-[#faf8f3] px-5 py-6 dark:border-white/10 dark:bg-[#1b2021] sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-[#ff5a1f]/10" />
        <div className="pointer-events-none absolute -left-1 top-8 h-40 w-40 rounded-full border border-[#ff5a1f]/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-semibold tracking-wide text-[#9a9286] dark:text-white/40">
              <span>عملیات فروشگاه</span><span className="h-1 w-1 rounded-full bg-[#ff5a1f]" /><span>زیرساخت موجودی</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">مدیریت انبارها</h1>
            <p className="mt-3 max-w-xl text-xs leading-7 text-[#77766f] dark:text-white/50">
              تمام انبارها در یک شهر قرار دارند. اولویت کمتر یعنی انبار زودتر برای تأمین سفارش بررسی می‌شود؛ موجودی هر محصول در هر انبار مستقل است.
            </p>
          </div>
          <button type="button" onClick={openCreate} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:-translate-y-0.5 hover:bg-[#ed4d15] focus:outline-none focus:ring-4 focus:ring-[#ff5a1f]/20">
            <AppIcon name="plus" size={16} />افزودن انبار
          </button>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] font-medium text-[#929087] dark:text-white/40">تمام انبارها</p>
          <div className="mt-3 flex items-end justify-between"><strong className="text-3xl font-black tabular-nums text-[#22272a] dark:text-white">{warehouses.length.toLocaleString('fa-IR')}</strong><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f0e9] text-[#555b5a] dark:bg-white/[0.06] dark:text-white/60"><AppIcon name="box" size={19} /></span></div>
        </div>
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] font-medium text-[#929087] dark:text-white/40">انبارهای فعال</p>
          <div className="mt-3 flex items-end justify-between"><strong className="text-3xl font-black tabular-nums text-[#22272a] dark:text-white">{activeCount.toLocaleString('fa-IR')}</strong><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf5ee] text-[#24834c] dark:bg-emerald-500/10 dark:text-emerald-300"><AppIcon name="check-circle" size={19} /></span></div>
        </div>
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]">
          <p className="text-[10px] font-medium text-[#929087] dark:text-white/40">استان‌های تحت پوشش</p>
          <div className="mt-3 flex items-end justify-between"><strong className="text-3xl font-black tabular-nums text-[#22272a] dark:text-white">{provincesCount.toLocaleString('fa-IR')}</strong><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4eee8] text-[#a56836] dark:bg-orange-500/10 dark:text-orange-300"><AppIcon name="truck" size={19} /></span></div>
        </div>
      </section>

      {error && !modalOpen && <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"><AppIcon name="minus-circle" size={16} /><span>{error}</span></div>}

      <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
        <div className="flex flex-col gap-2 border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">فهرست انبارها</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">اطلاعات مکانی و وضعیت عملیاتی انبارها</p></div>
          <span className="text-[10px] text-[#96938b] dark:text-white/40">{warehouses.length.toLocaleString('fa-IR')} مورد ثبت‌شده</span>
        </div>
        {loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((item) => <div key={item} className="h-[76px] animate-pulse rounded-xl bg-[#f2f1ed] dark:bg-white/[0.04]" />)}</div>
        ) : warehouses.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5f1ea] text-[#77766f] dark:bg-white/[0.06] dark:text-white/50"><AppIcon name="box" size={25} /></span>
            <h3 className="mt-4 text-sm font-bold text-[#303638] dark:text-white">هنوز انباری تعریف نشده است</h3>
            <p className="mt-2 max-w-sm text-[11px] leading-6 text-[#96938b] dark:text-white/40">اولین انبار فروشگاه را ثبت کنید. بعداً می‌توانید موجودی محصولات را بین انبارها توزیع کنید.</p>
            <button type="button" onClick={openCreate} className="mt-5 text-xs font-bold text-[#f05a25] hover:text-[#d94816]">ثبت اولین انبار</button>
          </div>
        ) : (
          <div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
            {warehouses.map((warehouse) => (
              <article key={warehouse._id} className="flex flex-col gap-4 px-5 py-5 transition hover:bg-[#fcfbf8] dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f3f0e9] text-[#4c5352] dark:bg-white/[0.06] dark:text-white/60"><AppIcon name="box" size={19} /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-extrabold text-[#252a2d] dark:text-white">{warehouse.name}</h3>
                      <span className="rounded-md bg-[#f3f1ec] px-2 py-1 font-mono text-[9px] font-semibold tracking-wide text-[#77766f] dark:bg-white/[0.07] dark:text-white/50">{warehouse.code}</span>
                      <span className={warehouse.isActive ? 'rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'rounded-full bg-[#f0efec] px-2 py-1 text-[9px] font-bold text-[#77766f] dark:bg-white/[0.07] dark:text-white/45'}>{warehouse.isActive ? 'فعال' : 'غیرفعال'}</span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-[10px] text-[#85837c] dark:text-white/45"><AppIcon name="truck" size={12} />{warehouse.province}، {warehouse.city}</p>
                    <p className="mt-1 truncate text-[10px] text-[#a09d95] dark:text-white/35">{warehouse.address}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 pr-[60px] sm:pr-0">
                  <button type="button" onClick={() => openEdit(warehouse)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e7e4dc] px-3 text-[10px] font-semibold text-[#5d625f] transition hover:border-[#ffb69b] hover:text-[#ed571f] dark:border-white/10 dark:text-white/65 dark:hover:border-[#ff5a1f]/40"><AppIcon name="edit" size={13} />ویرایش</button>
                  <button type="button" onClick={() => void toggleStatus(warehouse)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e7e4dc] px-3 text-[10px] font-semibold text-[#5d625f] transition hover:border-rose-200 hover:text-rose-600 dark:border-white/10 dark:text-white/65 dark:hover:border-rose-500/30">{warehouse.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {mounted && modalOpen && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
          <form onSubmit={submit} dir="rtl" className="my-auto w-full max-w-2xl overflow-hidden rounded-[22px] border border-white/10 bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
            <div className="flex items-start justify-between border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10 sm:px-7">
              <div><p className="text-[10px] font-semibold text-[#f05a25]">زیرساخت موجودی</p><h2 className="mt-1.5 text-lg font-black">{editing ? 'ویرایش مشخصات انبار' : 'تعریف انبار جدید'}</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">اطلاعات محل نگهداری کالا را وارد کنید.</p></div>
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} aria-label="بستن" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#77766f] transition hover:bg-[#efede8] dark:text-white/50 dark:hover:bg-white/[0.06]"><AppIcon name="close" size={18} /></button>
            </div>
            <div className="grid gap-x-4 gap-y-4 px-5 py-6 sm:grid-cols-2 sm:px-7">
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">نام انبار <span className="text-rose-500">*</span><input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} className={inputClass} placeholder="مثلاً انبار مرکزی تهران" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">کد انبار <span className="text-rose-500">*</span><input required minLength={2} maxLength={24} pattern="[a-zA-Z0-9_-]+" value={form.code} onChange={(e) => setForm((v) => ({ ...v, code: e.target.value.toUpperCase() }))} className={inputClass} dir="ltr" placeholder="TEH-01" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">استان <span className="text-rose-500">*</span><input required value={form.province} onChange={(e) => setForm((v) => ({ ...v, province: e.target.value }))} className={inputClass} placeholder="تهران" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">شهر <span className="text-rose-500">*</span><input required value={form.city} onChange={(e) => setForm((v) => ({ ...v, city: e.target.value }))} className={inputClass} placeholder="تهران" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">آدرس کامل <span className="text-rose-500">*</span><textarea required minLength={5} maxLength={500} value={form.address} onChange={(e) => setForm((v) => ({ ...v, address: e.target.value }))} rows={2} className={inputClass + ' h-auto min-h-20 resize-y py-3'} placeholder="نشانی دقیق محل انبار" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">کد پستی<input maxLength={20} value={form.postalCode} onChange={(e) => setForm((v) => ({ ...v, postalCode: e.target.value }))} className={inputClass} dir="ltr" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">تلفن تماس<input maxLength={30} value={form.phone} onChange={(e) => setForm((v) => ({ ...v, phone: e.target.value }))} className={inputClass} dir="ltr" /></label>
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">اولویت تأمین<input type="number" min={0} max={1000} value={form.priority} onChange={(e) => setForm((v) => ({ ...v, priority: Math.max(0, Number(e.target.value)) }))} className={inputClass} /><span className="block text-[9px] font-normal text-[#a09d95]">در شرایط برابر، عدد کمتر اولویت بالاتری دارد.</span></label>
              {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025] sm:flex-row sm:justify-end sm:px-7">
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-11 rounded-xl border border-[#e2ded5] px-5 text-xs font-semibold text-[#666a67] transition hover:bg-white dark:border-white/10 dark:text-white/60 dark:hover:bg-white/[0.05]">انصراف</button>
              <button disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-6 text-xs font-bold text-white shadow-md shadow-[#ff5a1f]/15 transition hover:bg-[#ed4d15] disabled:cursor-not-allowed disabled:opacity-50"><AppIcon name="check-circle" size={15} />{saving ? 'در حال ذخیره...' : editing ? 'ذخیره تغییرات' : 'ثبت انبار'}</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </div>
  );
}
