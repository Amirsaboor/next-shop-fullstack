'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type Warehouse = { _id: string; name: string; code: string; city: string; isActive: boolean };
type Product = {
  _id: string;
  name: string;
  productCode: string;
  hasVariants: boolean;
  variants: Array<{ _id: string; name: string; sku: string; isActive: boolean }>;
};
type InventoryRow = {
  _id: string;
  warehouse: Warehouse;
  product: Product;
  variant: string | null;
  quantity: number;
  reserved: number;
};
type MovementRow = {
  _id: string;
  type: 'opening' | 'purchase' | 'sale' | 'reservation' | 'reservation_release' | 'transfer_in' | 'transfer_out' | 'adjustment' | 'return';
  quantity: number;
  balanceBefore: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
  warehouse: { name: string; code: string } | null;
  product: { name: string; productCode: string } | null;
  relatedWarehouse: { name: string; code: string } | null;
};
type Dialog = 'adjust' | 'transfer' | null;

const movementLabels: Record<MovementRow['type'], string> = {
  opening: 'موجودی اولیه',
  purchase: 'ورود از خرید',
  sale: 'خروج بابت فروش',
  reservation: 'رزرو سفارش',
  reservation_release: 'آزادسازی رزرو',
  transfer_in: 'ورود انتقالی',
  transfer_out: 'خروج انتقالی',
  adjustment: 'اصلاح دستی',
  return: 'مرجوعی',
};

const fieldClass = 'h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';

function number(value: number) {
  return value.toLocaleString('fa-IR');
}

export default function InventoryPage() {
  const request = useRequestClient();
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [stockStatus, setStockStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [adjust, setAdjust] = useState({ warehouseId: '', productId: '', variantId: '', change: 1, note: '' });
  const [transfer, setTransfer] = useState({ fromWarehouseId: '', toWarehouseId: '', productId: '', variantId: '', quantity: 1, note: '' });

  useEffect(() => setMounted(true), []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: '1', limit: '100', stockStatus: 'all' });
      if (warehouseFilter) query.set('warehouseId', warehouseFilter);
      if (search) query.set('search', search);
      const [inventoryResult, warehouseResult, productResult, movementResult] = await Promise.all([
        request<InventoryRow[]>({ url: '/api/admin/inventory?' + query.toString(), errorTitle: 'دریافت موجودی انبار' }),
        request<Warehouse[]>({ url: '/api/admin/warehouses', errorTitle: 'دریافت انبارها' }),
        request<Product[]>({ url: '/api/admin/products?page=1&limit=100&status=all', errorTitle: 'دریافت محصولات' }),
        request<MovementRow[]>({ url: '/api/admin/inventory/movements?page=1&limit=8' + (warehouseFilter ? '&warehouseId=' + warehouseFilter : ''), errorTitle: 'دریافت گردش موجودی' }),
      ]);
      setRows(inventoryResult?.data ?? []);
      setWarehouses((warehouseResult?.data ?? []).filter((item) => item.isActive));
      setProducts(productResult?.data ?? []);
      setMovements(movementResult?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت اطلاعات موجودی ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request, stockStatus, warehouseFilter, search]);

  useEffect(() => { void loadData(); }, [loadData]);

  const totalPhysical = useMemo(() => rows.reduce((sum, row) => sum + row.quantity, 0), [rows]);
  const totalReserved = useMemo(() => rows.reduce((sum, row) => sum + row.reserved, 0), [rows]);
  const totalAvailable = totalPhysical - totalReserved;
  const productRows = useMemo(() => {
    const grouped = new Map<string, {
      product: Product;
      quantity: number;
      reserved: number;
      warehouses: Set<string>;
      variants: Set<string>;
    }>();
    for (const row of rows) {
      if (!row.product?._id) continue;
      const key = row.product._id;
      const current = grouped.get(key) ?? {
        product: row.product,
        quantity: 0,
        reserved: 0,
        warehouses: new Set<string>(),
        variants: new Set<string>(),
      };
      current.quantity += row.quantity;
      current.reserved += row.reserved;
      current.warehouses.add(row.warehouse?._id ?? '');
      current.variants.add(row.variant ?? 'base');
      grouped.set(key, current);
    }
    return Array.from(grouped.values()).map((item) => ({
      ...item,
      available: item.quantity - item.reserved,
      warehouseCount: item.warehouses.size,
      variantCount: item.variants.size,
    }));
  }, [rows]);
  const visibleProductRows = useMemo(() => productRows.filter((row) => {
    if (stockStatus === 'in_stock') return row.available > 0;
    if (stockStatus === 'low_stock') return row.available > 0 && row.available <= 5;
    if (stockStatus === 'out_of_stock') return row.available <= 0;
    return true;
  }), [productRows, stockStatus]);

  const adjustmentProduct = products.find((item) => item._id === adjust.productId);
  const transferProduct = products.find((item) => item._id === transfer.productId);

  function openAdjust() {
    setAdjust({ warehouseId: warehouses[0]?._id ?? '', productId: '', variantId: '', change: 1, note: '' });
    setError('');
    setDialog('adjust');
  }

  function openTransfer() {
    setTransfer({ fromWarehouseId: warehouses[0]?._id ?? '', toWarehouseId: warehouses[1]?._id ?? '', productId: '', variantId: '', quantity: 1, note: '' });
    setError('');
    setDialog('transfer');
  }

  async function submitAdjust(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await request({
        method: 'patch',
        url: '/api/admin/inventory',
        data: {
          warehouseId: adjust.warehouseId,
          productId: adjust.productId,
          variantId: adjust.variantId || null,
          change: Number(adjust.change),
          note: adjust.note,
        },
        errorTitle: 'اصلاح موجودی',
      });
      setDialog(null);
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'اصلاح موجودی انجام نشد');
    } finally {
      setSaving(false);
    }
  }

  async function submitTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await request({
        method: 'post',
        url: '/api/admin/inventory/transfers',
        data: {
          fromWarehouseId: transfer.fromWarehouseId,
          toWarehouseId: transfer.toWarehouseId,
          items: [{ productId: transfer.productId, variantId: transfer.variantId || null, quantity: Number(transfer.quantity) }],
          note: transfer.note,
        },
        errorTitle: 'انتقال موجودی',
      });
      setDialog(null);
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'انتقال موجودی انجام نشد');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-7">
      <header className="relative overflow-hidden rounded-[26px] border border-[#e7e1d7] bg-[#faf8f3] px-5 py-6 dark:border-white/10 dark:bg-[#1b2021] sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full border border-[#ff5a1f]/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-4 text-[10px] font-semibold tracking-wide text-[#9a9286] dark:text-white/40">عملیات فروشگاه / کنترل موجودی</p>
            <h1 className="text-2xl font-black tracking-tight text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">موجودی کالا</h1>
            <p className="mt-3 max-w-xl text-xs leading-7 text-[#77766f] dark:text-white/50">هر محصول فقط یک‌بار نمایش داده می‌شود؛ جزئیات انبارها و اصلاح موجودی را از صفحه همان محصول مدیریت کنید.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={openTransfer} disabled={warehouses.length < 2} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#ded9cf] bg-white px-4 text-xs font-bold text-[#525854] transition hover:border-[#ffb69b] hover:text-[#e9541d] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/70"><AppIcon name="truck" size={15} />انتقال بین انبارها</button>
            <button type="button" onClick={openAdjust} disabled={!warehouses.length || !products.length} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-xs font-bold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:bg-[#ed4d15] disabled:cursor-not-allowed disabled:opacity-40"><AppIcon name="plus" size={15} />اصلاح موجودی</button>
          </div>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">موجودی فیزیکی در نتایج</p><strong className="mt-3 block text-3xl font-black tabular-nums text-[#22272a] dark:text-white">{number(totalPhysical)}</strong></div>
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">رزروشده</p><strong className="mt-3 block text-3xl font-black tabular-nums text-amber-600 dark:text-amber-300">{number(totalReserved)}</strong></div>
        <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">قابل فروش</p><strong className="mt-3 block text-3xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">{number(totalAvailable)}</strong></div>
      </section>

      <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
        <div className="flex flex-col gap-3 border-b border-[#efede8] p-4 dark:border-white/[0.07] sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <label className="min-w-0 flex-1 space-y-1.5 text-[10px] font-semibold text-[#85837c] dark:text-white/50">جستجوی کالا
              <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setSearch(searchInput.trim()); }} placeholder="نام یا کد محصول" className={fieldClass} />
            </label>
            <label className="space-y-1.5 text-[10px] font-semibold text-[#85837c] dark:text-white/50 sm:w-48">انبار
              <select value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)} className={fieldClass}><option value="">همه انبارها</option>{warehouses.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select>
            </label>
            <label className="space-y-1.5 text-[10px] font-semibold text-[#85837c] dark:text-white/50 sm:w-40">وضعیت موجودی
              <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} className={fieldClass}><option value="all">همه</option><option value="in_stock">دارای موجودی</option><option value="low_stock">کم‌موجود</option><option value="out_of_stock">ناموجود</option></select>
            </label>
          </div>
          <button type="button" onClick={() => setSearch(searchInput.trim())} className="h-11 shrink-0 rounded-xl bg-[#202326] px-5 text-xs font-bold text-white transition hover:bg-[#383d40] dark:bg-white/10 dark:hover:bg-white/15">اعمال فیلتر</button>
        </div>
        {error && !dialog && <p role="alert" className="mx-5 mt-4 rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
        {loading ? (
          <div className="space-y-3 p-5">{[1,2,3,4].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-[#f2f1ed] dark:bg-white/[0.04]" />)}</div>
        ) : productRows.length === 0 ? (
          <div className="px-6 py-16 text-center"><AppIcon name="box" size={28} className="mx-auto text-[#aaa69c]" /><h3 className="mt-4 text-sm font-bold text-[#303638] dark:text-white">موجودی ثبت‌شده‌ای پیدا نشد</h3><p className="mt-2 text-[11px] text-[#96938b] dark:text-white/40">برای شروع، یک اصلاح موجودی ثبت کنید یا فیلترها را تغییر دهید.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right">
              <thead className="bg-[#f6f4ef] text-[10px] font-semibold text-[#8d8a82] dark:bg-white/[0.03] dark:text-white/40"><tr><th className="px-5 py-3">محصول</th><th className="px-4 py-3">تنوع / انبار</th><th className="px-4 py-3">فیزیکی</th><th className="px-4 py-3">رزروشده</th><th className="px-4 py-3">قابل فروش</th><th className="px-4 py-3">مدیریت</th></tr></thead>
              <tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
                {visibleProductRows.map((row) => (
                  <tr key={row.product._id} className="transition hover:bg-[#fcfbf8] dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-4"><p className="text-xs font-bold text-[#303638] dark:text-white">{row.product.name}</p><p className="mt-1 text-[9px] text-[#96938b] dark:text-white/40">{row.product.productCode}</p></td>
                    <td className="px-4 py-4 text-[10px] text-[#555b58] dark:text-white/70">{number(row.variantCount)} تنوع · {number(row.warehouseCount)} انبار</td>
                    <td className="px-4 py-4 text-xs font-bold tabular-nums text-[#303638] dark:text-white">{number(row.quantity)}</td>
                    <td className="px-4 py-4 text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-300">{number(row.reserved)}</td>
                    <td className="px-4 py-4"><span className={row.available > 5 ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : row.available > 0 ? 'rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'}>{number(row.available)}</span></td>
                    <td className="px-4 py-4"><Link href={'/admin/products/' + row.product._id} className="rounded-lg border border-[#e5e2dc] px-3 py-2 text-[9px] font-bold text-[#5d625f] hover:border-[#ffb69b] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/70">مدیریت موجودی</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
        <div className="flex flex-col gap-2 border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">دفتر گردش موجودی</h2>
            <p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">تاریخچه ثبت‌شده ورود، خروج، رزرو و انتقال کالا</p>
          </div>
          <span className="text-[10px] text-[#96938b] dark:text-white/40">۸ رویداد اخیر</span>
        </div>
        {loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-[#f2f1ed] dark:bg-white/[0.04]" />)}</div>
        ) : movements.length === 0 ? (
          <div className="px-6 py-10 text-center text-[11px] text-[#96938b] dark:text-white/40">هنوز گردش موجودی ثبت نشده است.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right">
              <thead className="bg-[#f6f4ef] text-[10px] text-[#8d8a82] dark:bg-white/[0.03] dark:text-white/40">
                <tr><th className="px-5 py-3">رویداد</th><th className="px-4 py-3">محصول</th><th className="px-4 py-3">انبار</th><th className="px-4 py-3">تغییر</th><th className="px-4 py-3">موجودی قبل / بعد</th><th className="px-4 py-3">تاریخ</th></tr>
              </thead>
              <tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
                {movements.map((movement) => {
                  const isInbound = movement.type === 'adjustment'
                    ? movement.balanceAfter > movement.balanceBefore
                    : ['opening', 'purchase', 'transfer_in', 'return'].includes(movement.type);
                  const isReservation = ['reservation', 'reservation_release'].includes(movement.type);
                  return (
                    <tr key={movement._id}>
                      <td className="px-5 py-3">
                        <span className="text-[10px] font-bold text-[#303638] dark:text-white">{movementLabels[movement.type]}</span>
                        {movement.note && <p className="mt-1 max-w-48 truncate text-[9px] text-[#96938b]">{movement.note}</p>}
                      </td>
                      <td className="px-4 py-3"><p className="text-[10px] font-semibold text-[#555b58] dark:text-white/70">{movement.product?.name ?? 'محصول حذف‌شده'}</p><p className="mt-1 font-mono text-[9px] text-[#96938b]">{movement.product?.productCode ?? '—'}</p></td>
                      <td className="px-4 py-3 text-[10px] text-[#555b58] dark:text-white/65">{movement.warehouse?.name ?? '—'}{movement.relatedWarehouse && <p className="mt-1 text-[9px] text-[#96938b]">از/به {movement.relatedWarehouse.name}</p>}</td>
                      <td className={isReservation ? 'px-4 py-3 text-[10px] font-bold text-amber-600 dark:text-amber-300' : isInbound ? 'px-4 py-3 text-[10px] font-bold text-emerald-700 dark:text-emerald-300' : 'px-4 py-3 text-[10px] font-bold text-rose-600 dark:text-rose-300'}>{isReservation ? '±' : isInbound ? '+' : '−'}{number(movement.quantity)}</td>
                      <td className="px-4 py-3 text-[10px] tabular-nums text-[#77766f] dark:text-white/55">{number(movement.balanceBefore)} ← {number(movement.balanceAfter)}</td>
                      <td className="px-4 py-3 text-[9px] text-[#85837c] dark:text-white/45">{new Date(movement.createdAt).toLocaleString('fa-IR')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {mounted && dialog && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDialog(null); }}>
          <form onSubmit={dialog === 'adjust' ? submitAdjust : submitTransfer} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[22px] border border-white/10 bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
            <div className="flex items-start justify-between border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10 sm:px-7">
              <div><p className="text-[10px] font-semibold text-[#f05a25]">کنترل موجودی</p><h2 className="mt-1.5 text-lg font-black">{dialog === 'adjust' ? 'اصلاح موجودی کالا' : 'انتقال بین انبارها'}</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">{dialog === 'adjust' ? 'افزایش یا کاهش موجودی فیزیکی با ثبت سابقه گردش' : 'انتقال اتمیک کالا؛ هر دو سمت در یک تراکنش ثبت می‌شوند'}</p></div>
              <button type="button" disabled={saving} onClick={() => setDialog(null)} aria-label="بستن" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#77766f] hover:bg-[#efede8] dark:text-white/50 dark:hover:bg-white/[0.06]"><AppIcon name="close" size={18} /></button>
            </div>
            <div className="grid gap-4 px-5 py-6 sm:grid-cols-2 sm:px-7">
              {dialog === 'adjust' ? (
                <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">انبار<select required value={adjust.warehouseId} onChange={(e) => setAdjust((v) => ({ ...v, warehouseId: e.target.value }))} className={fieldClass}>{warehouses.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
              ) : (
                <>
                  <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">انبار مبدأ<select required value={transfer.fromWarehouseId} onChange={(e) => setTransfer((v) => ({ ...v, fromWarehouseId: e.target.value }))} className={fieldClass}>{warehouses.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
                  <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">انبار مقصد<select required value={transfer.toWarehouseId} onChange={(e) => setTransfer((v) => ({ ...v, toWarehouseId: e.target.value }))} className={fieldClass}>{warehouses.filter((item) => item._id !== transfer.fromWarehouseId).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
                </>
              )}
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">محصول<select required value={dialog === 'adjust' ? adjust.productId : transfer.productId} onChange={(e) => dialog === 'adjust' ? setAdjust((v) => ({ ...v, productId: e.target.value, variantId: '' })) : setTransfer((v) => ({ ...v, productId: e.target.value, variantId: '' }))} className={fieldClass}><option value="">انتخاب محصول</option>{products.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.productCode}</option>)}</select></label>
              {(dialog === 'adjust' ? adjustmentProduct?.hasVariants : transferProduct?.hasVariants) && (
                <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">تنوع محصول<select required value={dialog === 'adjust' ? adjust.variantId : transfer.variantId} onChange={(e) => dialog === 'adjust' ? setAdjust((v) => ({ ...v, variantId: e.target.value })) : setTransfer((v) => ({ ...v, variantId: e.target.value }))} className={fieldClass}><option value="">انتخاب تنوع</option>{(dialog === 'adjust' ? adjustmentProduct?.variants : transferProduct?.variants)?.filter((item) => item.isActive).map((item) => <option key={item._id} value={item._id}>{item.name} · {item.sku}</option>)}</select></label>
              )}
              {dialog === 'adjust' ? (
                <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">مقدار تغییر (عدد مثبت برای افزایش، منفی برای کاهش)<input type="number" required step={1} value={adjust.change} onChange={(e) => setAdjust((v) => ({ ...v, change: Number(e.target.value) }))} className={fieldClass} /></label>
              ) : (
                <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">تعداد انتقال<input type="number" required min={1} step={1} value={transfer.quantity} onChange={(e) => setTransfer((v) => ({ ...v, quantity: Number(e.target.value) }))} className={fieldClass} /></label>
              )}
              <label className="space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55 sm:col-span-2">توضیحات / علت<input required={dialog === 'adjust'} minLength={dialog === 'adjust' ? 3 : undefined} maxLength={500} value={dialog === 'adjust' ? adjust.note : transfer.note} onChange={(e) => dialog === 'adjust' ? setAdjust((v) => ({ ...v, note: e.target.value })) : setTransfer((v) => ({ ...v, note: e.target.value }))} className={fieldClass} placeholder="علت عملیات را بنویسید" /></label>
              {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025] sm:flex-row sm:justify-end sm:px-7">
              <button type="button" disabled={saving} onClick={() => setDialog(null)} className="h-11 rounded-xl border border-[#e2ded5] px-5 text-xs font-semibold text-[#666a67] dark:border-white/10 dark:text-white/60">انصراف</button>
              <button disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-6 text-xs font-bold text-white disabled:opacity-50"><AppIcon name="check-circle" size={15} />{saving ? 'در حال ثبت...' : dialog === 'adjust' ? 'ثبت اصلاح موجودی' : 'تأیید انتقال'}</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </div>
  );
}
