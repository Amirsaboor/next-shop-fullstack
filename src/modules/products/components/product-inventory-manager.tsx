'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';

type ProductVariant = { _id: string; name: string; sku: string; isActive: boolean };
type Warehouse = { _id: string; name: string; code: string; city: string; isActive: boolean };
type InventoryBalance = {
  _id: string;
  warehouse: Warehouse;
  variant: string | null;
  quantity: number;
  reserved: number;
};
type ProductInventoryManagerProps = {
  productId: string;
  hasVariants: boolean;
  variants: ProductVariant[];
  onInventoryChanged?: () => void;
};

type Dialog = 'adjust' | 'transfer' | null;
const number = (value: number) => new Intl.NumberFormat('fa-IR').format(value);
const field = 'h-10 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none focus:border-[#ff8c62] dark:border-white/10 dark:bg-[#202526] dark:text-white';

export default function ProductInventoryManager({
  productId,
  hasVariants,
  variants,
  onInventoryChanged,
}: ProductInventoryManagerProps) {
  const request = useRequestClient();
  const showToast = useToast();
  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [adjust, setAdjust] = useState({ warehouseId: '', variantId: '', change: '1', note: '' });
  const [transfer, setTransfer] = useState({ fromWarehouseId: '', toWarehouseId: '', variantId: '', quantity: '1', note: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inventoryResult, warehouseResult] = await Promise.all([
        request<InventoryBalance[]>({
          url: '/api/admin/inventory?page=1&limit=100&productId=' + productId,
          errorTitle: 'دریافت موجودی محصول',
        }),
        request<Warehouse[]>({ url: '/api/admin/warehouses', errorTitle: 'دریافت انبارها' }),
      ]);
      setBalances(inventoryResult?.data ?? []);
      setWarehouses((warehouseResult?.data ?? []).filter((warehouse) => warehouse.isActive));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت موجودی محصول ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [productId, request]);

  useEffect(() => { void load(); }, [load]);

  const physical = balances.reduce((sum, item) => sum + item.quantity, 0);
  const reserved = balances.reduce((sum, item) => sum + item.reserved, 0);
  const available = physical - reserved;

  function openAdjust(balance?: InventoryBalance) {
    setAdjust({
      warehouseId: balance?.warehouse?._id ?? warehouses[0]?._id ?? '',
      variantId: balance?.variant ?? (hasVariants ? variants.find((variant) => variant.isActive)?._id ?? '' : ''),
      change: '1',
      note: '',
    });
    setError('');
    setDialog('adjust');
  }

  function openTransfer() {
    setTransfer({
      fromWarehouseId: warehouses[0]?._id ?? '',
      toWarehouseId: warehouses[1]?._id ?? '',
      variantId: hasVariants ? variants.find((variant) => variant.isActive)?._id ?? '' : '',
      quantity: '1',
      note: '',
    });
    setError('');
    setDialog('transfer');
  }

  async function submitAdjust(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const change = Number(adjust.change);
    if (!Number.isSafeInteger(change) || change === 0) {
      setError('مقدار اصلاح باید یک عدد صحیح غیرصفر باشد.');
      showToast('warning', 'مقدار اصلاح موجودی معتبر نیست', 'یک عدد صحیح غیرصفر وارد کنید.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await request({
        method: 'patch',
        url: '/api/admin/inventory',
        data: {
          warehouseId: adjust.warehouseId,
          productId,
          variantId: adjust.variantId || null,
          change,
          note: adjust.note,
        },
        errorTitle: 'اصلاح موجودی محصول',
        successMessage: 'موجودی محصول اصلاح شد',
      });
      setDialog(null);
      await load();
      onInventoryChanged?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'اصلاح موجودی انجام نشد');
    } finally {
      setSaving(false);
    }
  }

  async function submitTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(transfer.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      setError('تعداد انتقال باید عدد صحیح و حداقل یک باشد.');
      showToast('warning', 'تعداد انتقال معتبر نیست', 'تعداد باید عدد صحیح و حداقل یک باشد.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await request({
        method: 'post',
        url: '/api/admin/inventory/transfers',
        data: {
          fromWarehouseId: transfer.fromWarehouseId,
          toWarehouseId: transfer.toWarehouseId,
          items: [{ productId, variantId: transfer.variantId || null, quantity }],
          note: transfer.note,
        },
        errorTitle: 'انتقال موجودی محصول',
        successMessage: 'انتقال موجودی با موفقیت ثبت شد',
      });
      setDialog(null);
      await load();
      onInventoryChanged?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'انتقال موجودی انجام نشد');
    } finally {
      setSaving(false);
    }
  }

  const variantName = (variantId: string | null) =>
    variantId ? variants.find((variant) => variant._id === variantId)?.name ?? 'تنوع حذف‌شده' : 'محصول اصلی';

  return (
    <section dir="rtl" className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
      <div className="flex flex-col gap-4 border-b border-[#edf0f3] p-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <AppIcon name="box" size={17} className="text-[#ff5a1f]" />
            <h2 className="text-sm font-extrabold text-[#202326] dark:text-white">مدیریت موجودی</h2>
          </div>
          <p className="mt-1 text-[10px] text-[#9299a3]">موجودی این محصول در تمام انبارها؛ اصلاح و انتقال بدون خروج از صفحه محصول</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openTransfer} disabled={warehouses.length < 2} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e5e2dc] px-3 text-[10px] font-bold text-[#5d625f] disabled:opacity-40 dark:border-white/10 dark:text-white/70">
            <AppIcon name="truck" size={14} /> انتقال بین انبارها
          </button>
          <button type="button" onClick={() => openAdjust()} disabled={warehouses.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-3 text-[10px] font-bold text-white disabled:opacity-40">
            <AppIcon name="plus" size={14} /> اصلاح موجودی
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#edf0f3] dark:divide-white/10">
        <div className="p-4"><p className="text-[9px] text-[#9299a3]">فیزیکی</p><strong className="mt-1 block text-lg font-black tabular-nums dark:text-white">{number(physical)}</strong></div>
        <div className="p-4"><p className="text-[9px] text-[#9299a3]">رزروشده</p><strong className="mt-1 block text-lg font-black tabular-nums text-amber-600">{number(reserved)}</strong></div>
        <div className="p-4"><p className="text-[9px] text-[#9299a3]">قابل فروش</p><strong className="mt-1 block text-lg font-black tabular-nums text-emerald-600">{number(available)}</strong></div>
      </div>

      {error && !dialog && <p role="alert" className="mx-5 mb-4 rounded-lg bg-rose-50 p-3 text-[10px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
      {loading ? (
        <div className="space-y-3 p-5">{[1, 2].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-[#f1f2f3] dark:bg-white/[0.04]" />)}</div>
      ) : balances.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <AppIcon name="package" size={25} className="mx-auto text-[#a2a7ad]" />
          <p className="mt-3 text-xs font-bold text-[#454b52] dark:text-white">هنوز موجودی برای این محصول ثبت نشده است</p>
          <p className="mt-1 text-[10px] text-[#9299a3]">برای شروع، انبار و مقدار موجودی اولیه را از «اصلاح موجودی» ثبت کن.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-right">
            <thead className="bg-[#f7f8f9] text-[9px] text-[#9299a3] dark:bg-white/[0.03]">
              <tr><th className="px-5 py-3">انبار / تنوع</th><th className="px-3 py-3">فیزیکی</th><th className="px-3 py-3">رزروشده</th><th className="px-3 py-3">قابل فروش</th><th className="px-5 py-3">عملیات</th></tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f3] dark:divide-white/[0.06]">
              {balances.map((balance) => (
                <tr key={balance._id}>
                  <td className="px-5 py-4"><p className="text-[10px] font-bold text-[#343a43] dark:text-white">{balance.warehouse?.name ?? 'انبار حذف‌شده'}</p><p className="mt-1 text-[9px] text-[#9299a3]">{balance.warehouse?.city} · {variantName(balance.variant)}</p></td>
                  <td className="px-3 py-4 text-xs font-bold tabular-nums dark:text-white">{number(balance.quantity)}</td>
                  <td className="px-3 py-4 text-xs font-semibold tabular-nums text-amber-600">{number(balance.reserved)}</td>
                  <td className="px-3 py-4 text-xs font-bold tabular-nums text-emerald-600">{number(balance.quantity - balance.reserved)}</td>
                  <td className="px-5 py-4"><button type="button" onClick={() => openAdjust(balance)} className="rounded-lg border border-[#e5e2dc] px-3 py-2 text-[9px] font-bold text-[#5d625f] dark:border-white/10 dark:text-white/70">اصلاح</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 p-3" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}>
          <form onSubmit={dialog === 'adjust' ? submitAdjust : submitTransfer} dir="rtl" className="w-full max-w-lg space-y-4 rounded-2xl bg-[#fbfaf7] p-5 text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
            <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">{dialog === 'adjust' ? 'اصلاح موجودی محصول' : 'انتقال موجودی محصول'}</h3><button type="button" onClick={() => setDialog(null)} disabled={saving} className="text-xl text-[#9299a3]">×</button></div>
            {dialog === 'adjust' ? (
              <>
                <label className="block space-y-2 text-[10px] font-semibold">انبار<select required value={adjust.warehouseId} onChange={(event) => setAdjust((current) => ({ ...current, warehouseId: event.target.value }))} className={field}><option value="">انتخاب انبار</option>{warehouses.map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></label>
                {hasVariants && <label className="block space-y-2 text-[10px] font-semibold">تنوع<select required value={adjust.variantId} onChange={(event) => setAdjust((current) => ({ ...current, variantId: event.target.value }))} className={field}><option value="">انتخاب تنوع</option>{variants.filter((variant) => variant.isActive).map((variant) => <option key={variant._id} value={variant._id}>{variant.name} · {variant.sku}</option>)}</select></label>}
                <label className="block space-y-2 text-[10px] font-semibold">میزان تغییر (مثبت برای افزایش، منفی برای کاهش)<input required type="number" step="1" value={adjust.change} onChange={(event) => setAdjust((current) => ({ ...current, change: event.target.value }))} className={field} dir="ltr" /></label>
                <label className="block space-y-2 text-[10px] font-semibold">علت اصلاح<input required minLength={3} maxLength={500} value={adjust.note} onChange={(event) => setAdjust((current) => ({ ...current, note: event.target.value }))} className={field} /></label>
              </>
            ) : (
              <>
                <label className="block space-y-2 text-[10px] font-semibold">انبار مبدأ<select required value={transfer.fromWarehouseId} onChange={(event) => setTransfer((current) => ({ ...current, fromWarehouseId: event.target.value }))} className={field}><option value="">انتخاب انبار</option>{warehouses.map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></label>
                <label className="block space-y-2 text-[10px] font-semibold">انبار مقصد<select required value={transfer.toWarehouseId} onChange={(event) => setTransfer((current) => ({ ...current, toWarehouseId: event.target.value }))} className={field}><option value="">انتخاب انبار</option>{warehouses.filter((warehouse) => warehouse._id !== transfer.fromWarehouseId).map((warehouse) => <option key={warehouse._id} value={warehouse._id}>{warehouse.name}</option>)}</select></label>
                {hasVariants && <label className="block space-y-2 text-[10px] font-semibold">تنوع<select required value={transfer.variantId} onChange={(event) => setTransfer((current) => ({ ...current, variantId: event.target.value }))} className={field}><option value="">انتخاب تنوع</option>{variants.filter((variant) => variant.isActive).map((variant) => <option key={variant._id} value={variant._id}>{variant.name} · {variant.sku}</option>)}</select></label>}
                <label className="block space-y-2 text-[10px] font-semibold">تعداد انتقال<input required type="number" min="1" step="1" value={transfer.quantity} onChange={(event) => setTransfer((current) => ({ ...current, quantity: event.target.value }))} className={field} dir="ltr" /></label>
                <label className="block space-y-2 text-[10px] font-semibold">توضیحات (اختیاری)<input maxLength={500} value={transfer.note} onChange={(event) => setTransfer((current) => ({ ...current, note: event.target.value }))} className={field} /></label>
              </>
            )}
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-[10px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-[#e9e5dd] pt-4 dark:border-white/10"><button type="button" onClick={() => setDialog(null)} disabled={saving} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs dark:border-white/10">انصراف</button><button type="submit" disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'در حال ثبت...' : 'ثبت عملیات'}</button></div>
          </form>
        </div>
      )}
    </section>
  );
}
