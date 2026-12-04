'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useAdminToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

type OrderStatus = 'pending_payment' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
type OrderUser = { _id: string; firstName: string; lastName: string; mobile: string; email: string } | null;
type OrderItem = {
  productCode: string;
  name: string;
  image: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  variant: { name: string | null; sku: string | null; attributes: { name: string; value: string }[] };
  allocations?: Array<{ warehouse: string; quantity: number }>;
};
type Shipment = {
  _id: string;
  shipmentNumber: string;
  warehouse: { name: string; code: string; city: string; province: string };
  items: Array<{ orderItemIndex: number; product: { name: string; productCode: string }; variant: string | null; quantity: number }>;
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
  trackingCode: string;
  shippedAt: string | null;
  deliveredAt: string | null;
};
type WarehouseOption = {
  _id: string;
  name: string;
  code: string;
  city: string;
  province: string;
  isActive: boolean;
};
type OrderPaymentAttempt = {
  _id: string;
  methodSnapshot: { name: string; type: 'bank_transfer' | 'cod' | 'online' | 'crypto' | 'other' };
  amount: string;
  currency: 'TOMAN' | 'USDT';
  status: 'pending' | 'processing' | 'paid' | 'failed' | 'rejected' | 'refunded';
  proofUrl: string;
  txid: string;
  network: string;
  trackingCode: string;
  createdAt: string;
  submittedAt: string | null;
  verifiedAt: string | null;
  paidAt: string | null;
};
type OrderStatusHistory = { from: OrderStatus | null; to: OrderStatus; note: string; changedBy: { firstName: string; lastName: string } | null; changedAt: string; source: 'admin' | 'system' };
type Order = {
  _id: string;
  orderNumber: string;
  user: OrderUser;
  items: OrderItem[];
  shipments?: Shipment[];
  paymentAttempts?: OrderPaymentAttempt[];
  statusHistory?: OrderStatusHistory[];
  shippingAddress: {
    label: string; recipientName: string; mobile: string; province: string; city: string;
    postalCode: string; address: string; plaque: string; unit: string;
  };
  subtotal: number; shippingCost: number; discount: number; total: number; currency: string;
  status: OrderStatus;
  payment: { provider: string; status: PaymentStatus; transactionId: string; paidAt: string | null };
  customerNote: string;
  createdAt: string;
  updatedAt: string;
};
type Pagination = {
  page: number; limit: number; total: number; totalPages: number;
  hasNextPage: boolean; hasPreviousPage: boolean;
};
type OrderStats = { totalOrders: number; pendingReview: number; inProgress: number; monthlySales: number };
type OrderFilters = {
  search: string;
  status: 'all' | OrderStatus;
  paymentStatus: 'all' | PaymentStatus;
  dateFrom: string;
  dateTo: string;
  minTotal: string;
  maxTotal: string;
  city: string;
  sortBy: 'createdAt' | 'total';
  sortOrder: 'asc' | 'desc';
  limit: string;
};

const initialFilters: OrderFilters = {
  search: '', status: 'all', paymentStatus: 'all', dateFrom: '', dateTo: '',
  minTotal: '', maxTotal: '', city: '', sortBy: 'createdAt', sortOrder: 'desc', limit: '12',
};

const statusLabels: Record<OrderStatus, string> = {
  pending_payment: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال پردازش',
  shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده', refunded: 'مرجوع‌شده',
};
const paymentLabels: Record<PaymentStatus, string> = {
  pending: 'در انتظار پرداخت', paid: 'پرداخت موفق', failed: 'ناموفق',
  cancelled: 'لغوشده', refunded: 'مستردشده',
};
const statusStyles: Record<OrderStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
  paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
  processing: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400',
  shipped: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400',
  delivered: 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400',
  cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
  refunded: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/65',
};
const paymentStyles: Record<PaymentStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
  paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
  failed: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
  cancelled: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-white/60',
  refunded: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400',
};
const formatNumber = (value: number) => new Intl.NumberFormat('fa-IR').format(value);
const formatMoney = (value: number) => formatNumber(value) + ' تومان';
const formatDate = (value: string) => new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));
const getCustomerName = (user: OrderUser) => user ? (user.firstName + ' ' + user.lastName).trim() : 'کاربر حذف‌شده';

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-[10px] font-semibold text-[#737c88] dark:text-white/60">
      {label}{children}
    </label>
  );
}

const inputClass = 'h-10 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-[11px] font-normal text-[#343a43] outline-none transition focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white';

export default function OrdersPage() {
  const requestClient = useRequestClient();
  const showToast = useAdminToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const listRequestId = useRef(0);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1, limit: 12, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false,
  });
  const [stats, setStats] = useState<OrderStats>({ totalOrders: 0, pendingReview: 0, inProgress: 0, monthlySales: 0 });
  const [filters, setFilters] = useState<OrderFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<OrderFilters>(initialFilters);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusSuccess, setStatusSuccess] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [selectedNextStatus, setSelectedNextStatus] = useState<OrderStatus | ''>('');
  const [detailTab, setDetailTab] = useState<'summary' | 'workflow' | 'items' | 'shipping' | 'payment'>('summary');
  const [shipmentTrackingCodes, setShipmentTrackingCodes] = useState<Record<string, string>>({});
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [editForm, setEditForm] = useState({
    label: '', recipientName: '', mobile: '', province: '', city: '',
    postalCode: '', address: '', plaque: '', unit: '', customerNote: '',
  });
  const [allocationDraft, setAllocationDraft] = useState<Record<number, Array<{ warehouseId: string; quantity: string }>>>({});
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => setIsMounted(true), []);

  const loadOrders = useCallback(async () => {
    const requestId = ++listRequestId.current;
    setIsLoading(true);
    setError('');
    const params = new URLSearchParams({
      page: String(page),
      limit: appliedFilters.limit,
      status: appliedFilters.status,
      paymentStatus: appliedFilters.paymentStatus,
      sortBy: appliedFilters.sortBy,
      sortOrder: appliedFilters.sortOrder,
    });
    const optionalParams: Record<string, string> = {
      search: appliedFilters.search.trim(),
      dateFrom: appliedFilters.dateFrom,
      dateTo: appliedFilters.dateTo,
      minTotal: appliedFilters.minTotal,
      maxTotal: appliedFilters.maxTotal,
      city: appliedFilters.city.trim(),
    };
    Object.entries(optionalParams).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    try {
      const response = await requestClient<Order[]>({
        url: '/api/admin/orders?' + params.toString(),
        errorTitle: 'دریافت سفارش‌ها',
      });
      if (requestId !== listRequestId.current) return;
      if (!response) {
        setOrders([]);
        setError('دریافت سفارش‌ها با مشکل مواجه شد.');
        return;
      }
      setOrders(response.data ?? []);
      setPagination(response.pagination as Pagination);
      setStats(response.stats as OrderStats);
    } catch (requestError) {
      if (requestId !== listRequestId.current) return;
      setOrders([]);
      setError(requestError instanceof Error ? requestError.message : 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
    } finally {
      if (requestId === listRequestId.current) setIsLoading(false);
    }
  }, [requestClient, page, appliedFilters]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders, reloadKey]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedOrder(null);
      setDetailsError('');
      setStatusError('');
      setStatusSuccess('');
      setStatusNote('');
      setSelectedNextStatus('');
      setDetailTab('summary');
      return;
    }
    let isCurrent = true;

    async function loadDetails() {
      setSelectedOrder(null);
      setDetailsLoading(true);
      setDetailsError('');
      setStatusError('');
      setStatusSuccess('');
      setSelectedNextStatus('');
      setDetailTab('summary');
      try {
        const response = await requestClient<Order>({
          url: '/api/admin/orders/' + selectedId,
          errorTitle: 'دریافت جزئیات سفارش',
        });
        if (!isCurrent) return;
        if (!response?.data) {
          setDetailsError('جزئیات سفارش دریافت نشد.');
          return;
        }
        setSelectedOrder(response.data);
      } catch (requestError) {
        if (isCurrent) setDetailsError(requestError instanceof Error ? requestError.message : 'در دریافت جزئیات سفارش خطایی رخ داد.');
      } finally {
        if (isCurrent) setDetailsLoading(false);
      }
    }

    void loadDetails();
    return () => { isCurrent = false; };
  }, [requestClient, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !statusSaving && !editSaving) setSelectedId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, statusSaving, editSaving]);

  const activeFilterCount = useMemo(() => [
    appliedFilters.search,
    appliedFilters.status !== 'all',
    appliedFilters.paymentStatus !== 'all',
    appliedFilters.dateFrom,
    appliedFilters.dateTo,
    appliedFilters.minTotal,
    appliedFilters.maxTotal,
    appliedFilters.city,
  ].filter(Boolean).length, [appliedFilters]);

  const applyFilters = () => {
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      setError('تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.');
      return;
    }
    if (filters.minTotal && filters.maxTotal && Number(filters.minTotal) > Number(filters.maxTotal)) {
      setError('حداکثر مبلغ باید بیشتر از حداقل مبلغ باشد.');
      return;
    }
    setError('');
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
    setError('');
  };

  const updateOrderStatus = async (status: OrderStatus) => {
    if (!selectedOrder) return;
    if (statusNote.trim().length < 3) { setStatusError('برای تغییر وضعیت، توضیح حداقل ۳ کاراکتری وارد کنید.'); return; }
    setStatusSaving(true);
    setStatusError('');
    setStatusSuccess('');
    try {
      const response = await requestClient<Order>({
        method: 'patch',
        url: '/api/admin/orders/' + selectedOrder._id,
        data: { status, note: statusNote.trim() },
        errorTitle: 'تغییر وضعیت سفارش',
      });
      if (!response?.data) {
        setStatusError('تغییر وضعیت سفارش انجام نشد.');
        return;
      }
      setSelectedOrder((current) => current ? { ...current, ...response.data } : current);
      setStatusSuccess('وضعیت سفارش با موفقیت به‌روزرسانی شد.');
      setStatusNote('');
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'تغییر وضعیت سفارش با خطا مواجه شد.';
      setStatusError(message);
      showToast('error', 'تغییر وضعیت انجام نشد', message);
    } finally {
      setStatusSaving(false);
    }
  };

  const updateShipment = async (shipment: Shipment, status: 'shipped' | 'delivered') => {
    if (!selectedOrder) return;
    setStatusSaving(true);
    setStatusError('');
    setStatusSuccess('');
    try {
      const response = await requestClient<Order>({
        method: 'patch',
        url: '/api/admin/orders/' + selectedOrder._id + '/shipments/' + shipment._id,
        data: {
          status,
          trackingCode: shipmentTrackingCodes[shipment._id] ?? shipment.trackingCode ?? '',
        },
        errorTitle: status === 'shipped' ? 'ثبت ارسال محموله' : 'ثبت تحویل محموله',
      });
      if (!response?.data) {
        setStatusError('بروزرسانی محموله انجام نشد.');
        return;
      }
      setSelectedOrder(response.data);
      setStatusSuccess(status === 'shipped' ? 'ارسال محموله ثبت شد.' : 'تحویل محموله ثبت شد.');
      showToast('success', status === 'shipped' ? 'ارسال محموله ثبت شد' : 'تحویل محموله ثبت شد');
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'بروزرسانی محموله با خطا مواجه شد.';
      setStatusError(message);
      showToast('error', 'بروزرسانی محموله ناموفق بود', message);
    } finally {
      setStatusSaving(false);
    }
  };


  const startOrderEditing = async () => {
    if (!selectedOrder) return;
    setEditLoading(true);
    setEditError('');
    try {
      const response = await requestClient<WarehouseOption[]>({
        url: '/api/admin/warehouses',
        errorTitle: 'دریافت انبارها',
      });
      if (!response?.data) {
        setEditError('فهرست انبارها دریافت نشد.');
        return;
      }
      setWarehouses(response.data);
      setEditForm({
        label: selectedOrder.shippingAddress.label,
        recipientName: selectedOrder.shippingAddress.recipientName,
        mobile: selectedOrder.shippingAddress.mobile,
        province: selectedOrder.shippingAddress.province,
        city: selectedOrder.shippingAddress.city,
        postalCode: selectedOrder.shippingAddress.postalCode,
        address: selectedOrder.shippingAddress.address,
        plaque: selectedOrder.shippingAddress.plaque ?? '',
        unit: selectedOrder.shippingAddress.unit ?? '',
        customerNote: selectedOrder.customerNote ?? '',
      });
      setAllocationDraft(Object.fromEntries(selectedOrder.items.map((item, index) => [
        index,
        (item.allocations ?? []).map((allocation) => ({
          warehouseId: String(allocation.warehouse),
          quantity: String(allocation.quantity),
        })),
      ])) as Record<number, Array<{ warehouseId: string; quantity: string }>>);
      setIsEditingOrder(true);
      showToast('success', 'اطلاعات ویرایش آماده است', 'نشانی گیرنده و تخصیص انبارها را بررسی کنید.');
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'دریافت اطلاعات ویرایش سفارش ناموفق بود.';
      setEditError(message);
      showToast('error', 'دریافت اطلاعات ویرایش ناموفق بود', message);
    } finally {
      setEditLoading(false);
    }
  };

  const saveOrderEdits = async () => {
    if (!selectedOrder) return;
    setEditSaving(true);
    setEditError('');
    try {
      const allocations = selectedOrder.items.map((item, orderItemIndex) => {
        const rows = allocationDraft[orderItemIndex] ?? [];
        const normalized = rows
          .filter((row) => row.warehouseId && Number.isInteger(Number(row.quantity)) && Number(row.quantity) > 0)
          .map((row) => ({ warehouseId: row.warehouseId, quantity: Number(row.quantity) }));
        const total = normalized.reduce((sum, row) => sum + row.quantity, 0);
        if (new Set(normalized.map((row) => row.warehouseId)).size !== normalized.length) {
          throw new Error('برای هر قلم سفارش، یک انبار را فقط یک‌بار انتخاب کنید.');
        }
        if (total !== item.quantity || normalized.length !== rows.length) {
          throw new Error('مجموع تخصیص انبارها برای «' + item.name + '» باید دقیقاً ' + item.quantity + ' عدد باشد.');
        }
        return { orderItemIndex, items: normalized };
      });

      const response = await requestClient<Order>({
        method: 'put',
        url: '/api/admin/orders/' + selectedOrder._id,
        data: {
          shippingAddress: {
            label: editForm.label,
            recipientName: editForm.recipientName,
            mobile: editForm.mobile,
            province: editForm.province,
            city: editForm.city,
            postalCode: editForm.postalCode,
            address: editForm.address,
            plaque: editForm.plaque,
            unit: editForm.unit,
          },
          customerNote: editForm.customerNote,
          allocations,
        },
        errorTitle: 'ویرایش سفارش',
      });
      if (!response?.data) {
        setEditError('ویرایش سفارش انجام نشد.');
        return;
      }
      setSelectedOrder(response.data);
      setIsEditingOrder(false);
      setStatusSuccess('اطلاعات سفارش و تخصیص انبارها ذخیره شد.');
      showToast('success', 'سفارش ویرایش شد', 'اطلاعات گیرنده و تخصیص انبارها ذخیره شدند.');
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'ذخیره تغییرات سفارش ناموفق بود.';
      setEditError(message);
      showToast('error', 'ذخیره سفارش ناموفق بود', message);
    } finally {
      setEditSaving(false);
    }
  };

  const closeModal = () => {
    if (!statusSaving && !editSaving) setSelectedId(null);
  };

  const availableOrderStatuses: OrderStatus[] = selectedOrder
    ? (Object.keys(statusLabels) as OrderStatus[]).filter((status) => status !== selectedOrder.status)
    : [];

  const statsCards = [
    { label: 'کل سفارش‌ها', value: formatNumber(stats.totalOrders), note: 'تمام سفارش‌های ثبت‌شده', icon: 'file', tone: 'bg-[#fff0e9] text-[#ff5a1f]' },
    { label: 'در حال آماده‌سازی', value: formatNumber(stats.pendingReview), note: 'سفارش‌های تأییدشده برای آماده‌سازی', icon: 'clock', tone: 'bg-amber-50 text-amber-600' },
    { label: 'در مسیر ارسال', value: formatNumber(stats.inProgress), note: 'محموله‌های ارسال‌شده و تحویل‌نشده', icon: 'truck', tone: 'bg-blue-50 text-blue-600' },
    { label: 'فروش ماه جاری', value: formatMoney(stats.monthlySales), note: 'سفارش‌های دارای پرداخت موفق', icon: 'trending-up', tone: 'bg-emerald-50 text-emerald-600' },
  ];

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3] dark:text-white/40">
            <Link href="/admin" className="hover:text-[#ff5a1f]">داشبورد</Link>
            <span>/</span><span className="text-[#ff5a1f]">سفارش‌ها</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">مدیریت سفارش‌ها</h1>
          <p className="mt-2 text-xs text-[#8d949e] dark:text-white/45">پیگیری سفارش‌ها، پرداخت، اطلاعات مشتری و وضعیت ارسال.</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((current) => current + 1)}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#e8eaee] bg-white/70 px-4 text-[11px] font-semibold text-[#657080] transition hover:border-[#ffb69c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"
        >
          <AppIcon name="activity" size={14} /> بروزرسانی
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statsCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-white/85 bg-white/70 p-4 shadow-sm dark:border-white/10 dark:bg-[#20242c]/70 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] text-[#9299a3] dark:text-white/45">{card.label}</p>
              <span className={'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ' + card.tone}>
                <AppIcon name={card.icon} size={18} />
              </span>
            </div>
            <strong className="mt-3 block break-words text-xl font-extrabold tracking-tight text-[#252a31] dark:text-white sm:text-2xl">{card.value}</strong>
            <p className="mt-1 text-[9px] text-[#a0a6af] dark:text-white/35">{card.note}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/85 bg-white/70 p-4 shadow-[0_8px_30px_rgba(18,20,23,.045)] dark:border-white/10 dark:bg-[#20242c]/70 sm:p-5">
        <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#252a31] dark:text-white">فهرست سفارش‌ها</h2>
            <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">جست‌وجو در اطلاعات سفارش و مشتری، سپس اعمال فیلترهای ترکیبی.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeFilterCount > 0 && (
              <span className="rounded-lg bg-[#fff0e9] px-2.5 py-2 text-[10px] font-semibold text-[#e9511c] dark:bg-[#ff5a1f]/10 dark:text-[#ff8b62]">
                {formatNumber(activeFilterCount)} فیلتر فعال
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((current) => !current)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e8eaee] px-3 text-[10px] font-semibold text-[#657080] transition hover:border-[#ffb69c] dark:border-white/10 dark:text-white/65"
            >
              <AppIcon name="settings" size={14} />
              فیلترهای پیشرفته
              <AppIcon name="chevron" size={13} />
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_180px_180px]">
          <div className="relative">
            <AppIcon name="search" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9aa1ad]" />
            <input
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              onKeyDown={(event) => { if (event.key === 'Enter') applyFilters(); }}
              placeholder="شماره سفارش، مشتری، موبایل، ایمیل یا کد کالا..."
              className={inputClass + ' pr-9'}
            />
          </div>
          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as OrderFilters['status'] }))}
            className={inputClass}
          >
            <option value="all">همه وضعیت‌های سفارش</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select
            value={filters.paymentStatus}
            onChange={(event) => setFilters((current) => ({ ...current, paymentStatus: event.target.value as OrderFilters['paymentStatus'] }))}
            className={inputClass}
          >
            <option value="all">همه وضعیت‌های پرداخت</option>
            {Object.entries(paymentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        {showAdvancedFilters && (
          <div className="mt-4 border-t border-[#edf0f3] pt-4 dark:border-white/10">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FilterField label="از تاریخ">
                <input type="date" value={filters.dateFrom} max={filters.dateTo || undefined} onChange={(event) => setFilters((current) => ({ ...current, dateFrom: event.target.value }))} className={inputClass} />
              </FilterField>
              <FilterField label="تا تاریخ">
                <input type="date" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={(event) => setFilters((current) => ({ ...current, dateTo: event.target.value }))} className={inputClass} />
              </FilterField>
              <FilterField label="حداقل مبلغ (تومان)">
                <input type="number" min="0" inputMode="numeric" value={filters.minTotal} onChange={(event) => setFilters((current) => ({ ...current, minTotal: event.target.value }))} placeholder="مثلاً ۱۰۰۰۰۰۰" className={inputClass} />
              </FilterField>
              <FilterField label="حداکثر مبلغ (تومان)">
                <input type="number" min="0" inputMode="numeric" value={filters.maxTotal} onChange={(event) => setFilters((current) => ({ ...current, maxTotal: event.target.value }))} placeholder="مثلاً ۵۰۰۰۰۰۰۰" className={inputClass} />
              </FilterField>
              <FilterField label="شهر یا استان مقصد">
                <input value={filters.city} onChange={(event) => setFilters((current) => ({ ...current, city: event.target.value }))} placeholder="مثلاً تهران یا خراسان رضوی" className={inputClass} />
              </FilterField>
              <FilterField label="مرتب‌سازی بر اساس">
                <select value={filters.sortBy} onChange={(event) => setFilters((current) => ({ ...current, sortBy: event.target.value as OrderFilters['sortBy'] }))} className={inputClass}>
                  <option value="createdAt">تاریخ ثبت</option><option value="total">مبلغ سفارش</option>
                </select>
              </FilterField>
              <FilterField label="ترتیب نمایش">
                <select value={filters.sortOrder} onChange={(event) => setFilters((current) => ({ ...current, sortOrder: event.target.value as OrderFilters['sortOrder'] }))} className={inputClass}>
                  <option value="desc">نزولی</option><option value="asc">صعودی</option>
                </select>
              </FilterField>
              <FilterField label="تعداد در هر صفحه">
                <select value={filters.limit} onChange={(event) => setFilters((current) => ({ ...current, limit: event.target.value }))} className={inputClass}>
                  <option value="12">۱۲ سفارش</option><option value="24">۲۴ سفارش</option><option value="50">۵۰ سفارش</option>
                </select>
              </FilterField>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#edf0f3] pt-4 dark:border-white/10">
          <button type="button" onClick={clearFilters} className="h-10 rounded-xl px-4 text-[10px] font-semibold text-[#737c88] transition hover:bg-black/[0.04] dark:text-white/60 dark:hover:bg-white/[0.06]">پاک‌سازی فیلترها</button>
          <button type="button" onClick={applyFilters} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-[10px] font-bold text-white transition hover:bg-[#ed4d16]">
            <AppIcon name="settings" size={14} /> اعمال فیلترها
          </button>
        </div>

        {error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-3 text-[10px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
            <span>{error}</span>
            <button type="button" onClick={() => setReloadKey((current) => current + 1)} className="font-bold underline">تلاش مجدد</button>
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[980px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035] dark:text-white/40">
                {['شماره سفارش', 'مشتری', 'تاریخ ثبت', 'اقلام', 'مبلغ کل', 'پرداخت', 'وضعیت سفارش', 'جزئیات'].map((label) => (
                  <th key={label} className="border-y border-[#edf0f3] px-4 py-3 font-semibold first:rounded-r-lg last:rounded-l-lg dark:border-white/[0.06]">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index}>
                    {Array.from({ length: 8 }).map((__, cellIndex) => (
                      <td key={cellIndex} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                        <div className="h-3 animate-pulse rounded bg-[#e9edf1] dark:bg-white/10" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : orders.map((order) => {
                const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                return (
                  <tr key={order._id} className="text-[11px] transition hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]">
                    <td className="border-b border-[#f0f1f3] px-4 py-4 font-mono text-[10px] font-semibold text-[#59616c] dark:border-white/[0.06] dark:text-white/70">{order.orderNumber}</td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <p className="font-bold text-[#343a43] dark:text-white/85">{getCustomerName(order.user)}</p>
                      <p className="mt-1 text-[9px] text-[#a0a6af]">{order.user?.mobile ?? order.shippingAddress.mobile}</p>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 text-[10px] text-[#818995] dark:border-white/[0.06] dark:text-white/50">{formatDate(order.createdAt)}</td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 text-[#59616c] dark:border-white/[0.06] dark:text-white/65">{formatNumber(itemCount)} عدد</td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 font-bold text-[#343a43] dark:border-white/[0.06] dark:text-white/80">{formatMoney(order.total)}</td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <span className={'rounded-full px-2.5 py-1 text-[9px] font-semibold ' + paymentStyles[order.payment.status]}>{paymentLabels[order.payment.status]}</span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <span className={'rounded-full px-2.5 py-1 text-[9px] font-semibold ' + statusStyles[order.status]}>{statusLabels[order.status]}</span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]">
                      <button type="button" onClick={() => setSelectedId(order._id)} className="rounded-lg border border-[#e8eaee] px-3 py-2 text-[9px] font-semibold text-[#68717d] transition hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/60">مشاهده جزئیات</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!isLoading && !error && orders.length === 0 && (
            <div className="py-14 text-center">
              <AppIcon name="package" size={30} className="text-[#c4c9d1]" />
              <p className="mt-3 text-xs font-semibold text-[#68717d] dark:text-white/60">سفارشی با این مشخصات پیدا نشد.</p>
              <p className="mt-1 text-[10px] text-[#a0a6af]">فیلترها را تغییر دهید یا آن‌ها را پاک کنید.</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[#edf0f3] pt-4 text-[10px] text-[#9299a3] dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between">
          <span>
            {formatNumber(pagination.total)} سفارش پیدا شد
            {pagination.total > 0 && <> · نمایش {formatNumber((page - 1) * pagination.limit + 1)} تا {formatNumber(Math.min(page * pagination.limit, pagination.total))}</>}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" disabled={!pagination.hasPreviousPage || isLoading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="h-9 rounded-lg border border-[#e8eaee] px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10">قبلی</button>
            <span className="min-w-24 text-center">صفحه {formatNumber(pagination.page)} از {formatNumber(pagination.totalPages)}</span>
            <button type="button" disabled={!pagination.hasNextPage || isLoading} onClick={() => setPage((current) => current + 1)} className="h-9 rounded-lg border border-[#e8eaee] px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10">بعدی</button>
          </div>
        </div>
      </section>

      {isMounted && selectedId && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="order-modal-title" className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/70 bg-[#f8f9fb] text-[#17191d] shadow-2xl dark:border-white/10 dark:bg-[#1c2028] dark:text-white">
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e9ebef] px-5 py-4 dark:border-white/10 sm:px-7">
              <div className="min-w-0">
                <p className="text-[10px] text-[#9299a3]">جزئیات و مدیریت سفارش</p>
                <h2 id="order-modal-title" className="mt-2 break-all text-base font-extrabold sm:text-lg">{selectedOrder?.orderNumber ?? 'در حال دریافت سفارش...'}</h2>
                {selectedOrder && <p className="mt-1 text-[10px] text-[#9299a3]">{formatDate(selectedOrder.createdAt)}</p>}
              </div>
              <button type="button" onClick={closeModal} disabled={statusSaving || editSaving} aria-label="بستن پنجره" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-[#7d8591] transition hover:bg-black/[0.05] hover:text-[#ff5a1f] disabled:opacity-40 dark:hover:bg-white/[0.07]">×</button>
            </header>

            <div className="order-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
              {detailsLoading && (
                <div className="space-y-4">
                  <div className="h-24 animate-pulse rounded-2xl bg-[#e9edf1] dark:bg-white/10" />
                  <div className="h-44 animate-pulse rounded-2xl bg-[#e9edf1] dark:bg-white/10" />
                  <div className="h-32 animate-pulse rounded-2xl bg-[#e9edf1] dark:bg-white/10" />
                </div>
              )}
              {!detailsLoading && detailsError && (
                <div className="py-12 text-center">
                  <p className="text-xs text-rose-500">{detailsError}</p>
                  <button type="button" onClick={() => setSelectedId(null)} className="mt-4 text-[10px] font-bold text-[#ff5a1f]">بستن</button>
                </div>
              )}

              {!detailsLoading && !detailsError && selectedOrder && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1 rounded-xl border border-[#e7e2d9] bg-[#f7f5f0] p-1 dark:border-white/10 dark:bg-white/[0.035]">
                    {([{id:'summary',label:'نمای کلی'},{id:'workflow',label:'وضعیت و تاریخچه'},{id:'items',label:'اقلام و ویرایش'},{id:'shipping',label:'ارسال و رهگیری'},{id:'payment',label:'پرداخت'}] as const).map((tab)=><button key={tab.id} type="button" onClick={()=>setDetailTab(tab.id)} className={'rounded-lg px-3 py-2.5 text-[10px] font-bold transition '+(detailTab===tab.id?'bg-[#202326] text-white shadow-sm dark:bg-[#ff5a1f]':'text-[#74776f] hover:bg-white dark:text-white/55 dark:hover:bg-white/[0.06]')}>{tab.label}</button>)}
                  </div>
                  {detailTab==='summary'&&<div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <p className="text-[9px] text-[#9299a3]">اطلاعات مشتری</p>
                      <p className="mt-2 text-xs font-bold">{getCustomerName(selectedOrder.user)}</p>
                      <p className="mt-1 text-[10px] text-[#9299a3]">{selectedOrder.user?.mobile ?? selectedOrder.shippingAddress.mobile}</p>
                      <p className="mt-1 break-all text-[10px] text-[#9299a3]">{selectedOrder.user?.email ?? 'ایمیل ثبت نشده'}</p>
                    </div>
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <p className="text-[9px] text-[#9299a3]">وضعیت فعلی</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className={'rounded-full px-3 py-1.5 text-[10px] font-semibold ' + statusStyles[selectedOrder.status]}>{statusLabels[selectedOrder.status]}</span>
                        <span className={'rounded-full px-3 py-1.5 text-[10px] font-semibold ' + paymentStyles[selectedOrder.payment.status]}>{paymentLabels[selectedOrder.payment.status]}</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <h3 className="text-xs font-bold">خلاصه مبالغ</h3>
                    <div className="mt-3 space-y-2 text-[10px]">
                      <div className="flex justify-between gap-2"><span className="text-[#9299a3]">جمع محصولات</span><span>{formatMoney(selectedOrder.subtotal)}</span></div>
                      <div className="flex justify-between gap-2"><span className="text-[#9299a3]">هزینه ارسال</span><span>{formatMoney(selectedOrder.shippingCost)}</span></div>
                      <div className="flex justify-between gap-2"><span className="text-[#9299a3]">تخفیف</span><span>{formatMoney(selectedOrder.discount)}</span></div>
                      <div className="flex justify-between gap-2 border-t border-[#edf0f3] pt-3 text-xs font-extrabold dark:border-white/10"><span>مبلغ نهایی</span><span className="text-[#ff5a1f]">{formatMoney(selectedOrder.total)}</span></div>
                    </div>
                  </div>

                  {selectedOrder.customerNote && (
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <h3 className="text-xs font-bold">یادداشت مشتری</h3>
                      <p className="mt-2 whitespace-pre-wrap text-[10px] leading-6 text-[#737c88] dark:text-white/65">{selectedOrder.customerNote}</p>
                    </div>
                  )}</div>}
                  {detailTab==='workflow'&&<div className="space-y-4"><div>
                        <h3 className="text-xs font-bold">تغییر وضعیت سفارش</h3>
                        <p className="mt-1 text-[9px] text-[#9299a3]">تغییر دستی وضعیت ثبت می‌شود؛ پرداخت و ارسال مستقل باقی می‌مانند.</p>
                      </div>
                      <span className="rounded-lg bg-[#f3f0e9] px-3 py-2 text-[10px] font-bold dark:bg-white/[0.06]">وضعیت فعلی: {statusLabels[selectedOrder.status]}</span>
                    </div>
                    <label className="mt-3 block space-y-2 text-[10px] font-semibold text-[#737c88] dark:text-white/60">۱. ابتدا دلیل تغییر را بنویسید<textarea value={statusNote} onChange={(event) => setStatusNote(event.target.value)} rows={3} maxLength={500} placeholder="مثلاً مشتری درخواست تغییر وضعیت داده است..." className="w-full resize-y rounded-xl border border-[#e5e8ed] bg-white p-3 text-[11px] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white" /></label>
                    <label className="mt-3 block space-y-2 text-[10px] font-semibold text-[#737c88] dark:text-white/60">۲. وضعیت جدید را انتخاب کنید<select value={selectedNextStatus} onChange={(event) => setSelectedNextStatus(event.target.value as OrderStatus | '')} disabled={statusSaving} className="h-11 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-[11px] outline-none focus:border-[#ff9b78] disabled:opacity-50 dark:border-white/10 dark:bg-[#1c2028] dark:text-white"><option value="">انتخاب وضعیت جدید</option>{availableOrderStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-[9px] text-[#9299a3]">۳. پس از بررسی، تغییر را ثبت کنید.</p><button type="button" disabled={statusSaving || !selectedNextStatus || statusNote.trim().length<3} onClick={() => selectedNextStatus && void updateOrderStatus(selectedNextStatus)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{statusSaving?'در حال ثبت تغییر...':'ثبت تغییر وضعیت'}</button></div>
                    {statusSaving && <p className="mt-3 text-[10px] text-[#9299a3]">در حال ذخیره وضعیت...</p>}
                    {statusError && <p className="mt-3 text-[10px] text-rose-500">{statusError}</p>}
                    {statusSuccess && <p className="mt-3 text-[10px] text-emerald-600 dark:text-emerald-400">{statusSuccess}</p>}
                  </div>

                  <section className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <div className="flex items-center justify-between gap-3"><div><h3 className="text-xs font-bold">تاریخچه تغییر وضعیت</h3><p className="mt-1 text-[9px] text-[#9299a3]">تمام تغییرات، دلیل آن‌ها و مدیر ثبت‌کننده</p></div><span className="rounded-lg bg-[#f4f2ed] px-2 py-1 text-[9px] dark:bg-white/[0.06]">{formatNumber(selectedOrder.statusHistory?.length ?? 0)} رویداد</span></div>
                    {(selectedOrder.statusHistory ?? []).length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-[#e5e2dc] p-4 text-center text-[10px] text-[#9299a3] dark:border-white/10">برای این سفارش هنوز تاریخچه‌ای ثبت نشده است.</p> : <ol className="mt-4 space-y-4">{[...(selectedOrder.statusHistory ?? [])].reverse().map((entry,index)=><li key={entry.changedAt+index} className="relative border-r-2 border-[#ffb18f] pr-4"><span className="absolute -right-[5px] top-1 h-2 w-2 rounded-full bg-[#ff5a1f]"/><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold">{entry.from ? statusLabels[entry.from]+' ← '+statusLabels[entry.to] : 'ثبت سفارش'}</p><time className="text-[9px] text-[#9299a3]">{formatDate(entry.changedAt)}</time></div><p className="mt-2 whitespace-pre-wrap text-[10px] leading-6 text-[#68717d] dark:text-white/65">{entry.note}</p><p className="mt-1 text-[9px] text-[#a0a6af]">{entry.source==='system'?'سیستم':'مدیر'}{entry.changedBy ? ' · '+(entry.changedBy.firstName+' '+entry.changedBy.lastName).trim() : ''}</p></li>)}</ol>}
                  </section>

                  <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      </div>}
                  {detailTab==='items'&&<div className="space-y-4"><div>
                        <h3 className="text-xs font-bold">اطلاعات قابل ویرایش سفارش</h3>
                        <p className="mt-1 text-[9px] text-[#9299a3]">اطلاعات گیرنده و تخصیص انبارها تا پیش از شروع ارسال قابل اصلاح است.</p>
                      </div>
                      {!isEditingOrder && (
                        <button
                          type="button"
                          onClick={() => void startOrderEditing()}
                          disabled={editLoading || selectedOrder.status === 'cancelled' || selectedOrder.status === 'refunded' || selectedOrder.status === 'delivered' || selectedOrder.status === 'shipped' || (selectedOrder.shipments ?? []).some((shipment) => shipment.status !== 'pending')}
                          className="h-9 rounded-lg border border-[#ffb69c] px-4 text-[10px] font-bold text-[#ff5a1f] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {editLoading ? 'در حال دریافت...' : 'ویرایش سفارش'}
                        </button>
                      )}
                    </div>
                    {editError && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-[10px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{editError}</p>}
                    {isEditingOrder && (
                      <div className="mt-4 space-y-4">
                        <div>
                          <h4 className="mb-3 text-[10px] font-bold">اطلاعات گیرنده و نشانی</h4>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {([
                              ['recipientName', 'نام گیرنده'],
                              ['mobile', 'شماره موبایل'],
                              ['province', 'استان'],
                              ['city', 'شهر'],
                              ['postalCode', 'کد پستی'],
                              ['label', 'عنوان آدرس'],
                              ['plaque', 'پلاک'],
                              ['unit', 'واحد'],
                            ] as const).map(([field, label]) => (
                              <label key={field} className="space-y-1 text-[9px] text-[#9299a3]">
                                <span>{label}</span>
                                <input
                                  value={editForm[field]}
                                  onChange={(event) => setEditForm((current) => ({ ...current, [field]: event.target.value }))}
                                  className={inputClass}
                                />
                              </label>
                            ))}
                            <label className="space-y-1 text-[9px] text-[#9299a3] sm:col-span-2">
                              <span>نشانی کامل</span>
                              <textarea
                                value={editForm.address}
                                onChange={(event) => setEditForm((current) => ({ ...current, address: event.target.value }))}
                                rows={2}
                                className="w-full rounded-xl border border-[#e5e8ed] bg-white p-3 text-[10px] text-[#343a43] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                              />
                            </label>
                            <label className="space-y-1 text-[9px] text-[#9299a3] sm:col-span-2">
                              <span>یادداشت سفارش</span>
                              <textarea
                                value={editForm.customerNote}
                                onChange={(event) => setEditForm((current) => ({ ...current, customerNote: event.target.value }))}
                                rows={2}
                                maxLength={500}
                                className="w-full rounded-xl border border-[#e5e8ed] bg-white p-3 text-[10px] text-[#343a43] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="border-t border-[#edf0f3] pt-4 dark:border-white/10">
                          <h4 className="mb-1 text-[10px] font-bold">تخصیص اقلام به انبارها</h4>
                          <p className="mb-3 text-[9px] text-[#9299a3]">مجموع تعدادهای تخصیص‌یافته باید با تعداد سفارش هر محصول برابر باشد.</p>
                          <div className="space-y-4">
                            {selectedOrder.items.map((item, itemIndex) => {
                              const rows = allocationDraft[itemIndex] ?? [];
                              const allocatedTotal = rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
                              return (
                                <div key={itemIndex} className="rounded-xl border border-[#e9ebef] p-3 dark:border-white/10">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[10px] font-bold">{item.name}</p>
                                    <span className={'text-[9px] font-semibold ' + (allocatedTotal === item.quantity ? 'text-emerald-600' : 'text-rose-500')}>
                                      تخصیص {formatNumber(allocatedTotal)} از {formatNumber(item.quantity)}
                                    </span>
                                  </div>
                                  <div className="mt-3 space-y-2">
                                    {rows.map((row, rowIndex) => (
                                      <div key={rowIndex} className="flex flex-wrap gap-2">
                                        <select
                                          value={row.warehouseId}
                                          onChange={(event) => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).map((entry, index) => index === rowIndex ? { ...entry, warehouseId: event.target.value } : entry),
                                          }))}
                                          className="h-10 min-w-0 flex-1 rounded-lg border border-[#e5e8ed] bg-white px-2 text-[9px] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                        >
                                          <option value="">انتخاب انبار</option>
                                          {warehouses.map((warehouse) => (
                                            <option key={warehouse._id} value={warehouse._id} disabled={!warehouse.isActive && row.warehouseId !== warehouse._id}>{warehouse.name} · {warehouse.city}{warehouse.isActive ? '' : ' (غیرفعال)'}</option>
                                          ))}
                                        </select>
                                        <input
                                          type="number"
                                          min="1"
                                          step="1"
                                          value={row.quantity}
                                          onChange={(event) => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).map((entry, index) => index === rowIndex ? { ...entry, quantity: event.target.value } : entry),
                                          }))}
                                          className="h-10 w-24 rounded-lg border border-[#e5e8ed] bg-white px-2 text-center text-[10px] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).filter((_, index) => index !== rowIndex),
                                          }))}
                                          className="h-10 rounded-lg px-3 text-[9px] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                        >حذف</button>
                                      </div>
                                    ))}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setAllocationDraft((current) => ({
                                      ...current,
                                      [itemIndex]: [...(current[itemIndex] ?? []), { warehouseId: '', quantity: '1' }],
                                    }))}
                                    className="mt-3 text-[9px] font-bold text-[#ff5a1f]"
                                  >+ افزودن انبار</button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <h3 className="text-xs font-bold">اقلام سفارش</h3>
                    <div className="mt-3 divide-y divide-[#edf0f3] dark:divide-white/10">
                      {selectedOrder.items.map((item, index) => (
                        <div key={index} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold">{item.name}</p>
                            <p className="mt-1 text-[9px] text-[#9299a3]">
                              کد کالا: {item.productCode}{item.variant?.name ? ' · ' + item.variant.name : ''}{item.variant?.sku ? ' · ' + item.variant.sku : ''}
                            </p>
                            {item.variant?.attributes?.length > 0 && (
                              <p className="mt-1 text-[9px] text-[#9299a3]">
                                {item.variant.attributes.map((attribute) => attribute.name + ': ' + attribute.value).join('، ')}
                              </p>
                            )}
                          </div>
                          <div className="text-left">
                            <p className="text-[10px] font-bold">{formatMoney(item.lineTotal)}</p>
                            <p className="mt-1 text-[9px] text-[#9299a3]">{formatNumber(item.quantity)} × {formatMoney(item.unitPrice)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  </div>}
                  {detailTab==='shipping'&&<div className="space-y-4"><div className="flex flex-wrap justify-end gap-2 border-t border-[#edf0f3] pt-3 dark:border-white/10">
                          <button type="button" disabled={editSaving} onClick={() => { setIsEditingOrder(false); setEditError(''); }} className="h-10 rounded-lg border border-[#e5e8ed] px-4 text-[10px] font-semibold dark:border-white/10">انصراف</button>
                          <button type="button" disabled={editSaving} onClick={() => void saveOrderEdits()} className="h-10 rounded-lg bg-[#ff5a1f] px-5 text-[10px] font-bold text-white disabled:opacity-50">{editSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</button>
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedOrder.shipments && selectedOrder.shipments.length > 0 && (
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><h3 className="text-xs font-bold">محموله‌های انبارها</h3><p className="mt-1 text-[9px] text-[#9299a3]">هر انبار می‌تواند بخش مربوط به خودش از سفارش را جداگانه ارسال کند.</p></div>
                        <span className="rounded-full bg-[#f3f0e9] px-3 py-1 text-[9px] font-semibold text-[#6c706c] dark:bg-white/[0.06] dark:text-white/55">{formatNumber(selectedOrder.shipments.length)} محموله</span>
                      </div>
                      <div className="mt-4 space-y-3">
                        {selectedOrder.shipments.map((shipment) => (
                          <article key={shipment._id} className="rounded-xl border border-[#e9e5dd] p-3 dark:border-white/10 sm:p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div><p className="text-[11px] font-bold">{shipment.warehouse?.name ?? 'انبار'}</p><p className="mt-1 text-[9px] text-[#9299a3]">{shipment.warehouse?.city}، {shipment.warehouse?.province} · {shipment.warehouse?.code}</p><p className="mt-1 font-mono text-[9px] text-[#9299a3]">{shipment.shipmentNumber}</p></div>
                              <span className={'rounded-full px-3 py-1.5 text-[9px] font-semibold ' + (shipment.status === 'delivered' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : shipment.status === 'shipped' ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300' : shipment.status === 'cancelled' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300')}>
                                {shipment.status === 'delivered' ? 'تحویل‌شده' : shipment.status === 'shipped' ? 'ارسال‌شده' : shipment.status === 'cancelled' ? 'لغوشده' : 'آماده ارسال'}
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {shipment.items.map((item, index) => <span key={index} className="rounded-lg bg-[#f5f3ed] px-2.5 py-1.5 text-[9px] text-[#676d69] dark:bg-white/[0.05] dark:text-white/60">{item.product?.name ?? 'کالا'} × {formatNumber(item.quantity)}</span>)}
                            </div>
                            {shipment.status !== 'delivered' && shipment.status !== 'cancelled' && (
                              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                                <input
                                  value={shipmentTrackingCodes[shipment._id] ?? shipment.trackingCode ?? ''}
                                  onChange={(event) => setShipmentTrackingCodes((current) => ({ ...current, [shipment._id]: event.target.value }))}
                                  placeholder="کد رهگیری (اختیاری)"
                                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#e5e8ed] bg-white px-3 text-[10px] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                />
                                <button
                                  type="button"
                                  disabled={statusSaving}
                                  onClick={() => void updateShipment(shipment, shipment.status === 'pending' ? 'shipped' : 'delivered')}
                                  className="h-10 shrink-0 rounded-lg bg-[#ff5a1f] px-4 text-[10px] font-bold text-white disabled:opacity-50"
                                >
                                  {statusSaving ? 'در حال ثبت...' : shipment.status === 'pending' ? 'ثبت ارسال محموله' : 'ثبت تحویل محموله'}
                                </button>
                              </div>
                            )}
                            {shipment.trackingCode && <p className="mt-2 text-[9px] text-[#9299a3]">کد رهگیری: <b className="font-mono">{shipment.trackingCode}</b></p>}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  </div>}
                  {detailTab==='payment'&&<div className="space-y-4"><section className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <div className="flex items-center justify-between gap-3"><div><h3 className="text-xs font-bold">تاریخچه تغییر وضعیت</h3><p className="mt-1 text-[9px] text-[#9299a3]">تمام تغییرات، دلیل آن‌ها و مدیر ثبت‌کننده</p></div><span className="rounded-lg bg-[#f4f2ed] px-2 py-1 text-[9px] dark:bg-white/[0.06]">{formatNumber(selectedOrder.statusHistory?.length ?? 0)} رویداد</span></div>
                    {(selectedOrder.statusHistory ?? []).length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-[#e5e2dc] p-4 text-center text-[10px] text-[#9299a3] dark:border-white/10">برای این سفارش هنوز تاریخچه‌ای ثبت نشده است.</p> : <ol className="mt-4 space-y-4">{[...(selectedOrder.statusHistory ?? [])].reverse().map((entry,index)=><li key={entry.changedAt+index} className="relative border-r-2 border-[#ffb18f] pr-4"><span className="absolute -right-[5px] top-1 h-2 w-2 rounded-full bg-[#ff5a1f]"/><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-bold">{entry.from ? statusLabels[entry.from]+' ← '+statusLabels[entry.to] : 'ثبت سفارش'}</p><time className="text-[9px] text-[#9299a3]">{formatDate(entry.changedAt)}</time></div><p className="mt-2 whitespace-pre-wrap text-[10px] leading-6 text-[#68717d] dark:text-white/65">{entry.note}</p><p className="mt-1 text-[9px] text-[#a0a6af]">{entry.source==='system'?'سیستم':'مدیر'}{entry.changedBy ? ' · '+(entry.changedBy.firstName+' '+entry.changedBy.lastName).trim() : ''}</p></li>)}</ol>}
                  </section>

                  <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold">اطلاعات قابل ویرایش سفارش</h3>
                        <p className="mt-1 text-[9px] text-[#9299a3]">اطلاعات گیرنده و تخصیص انبارها تا پیش از شروع ارسال قابل اصلاح است.</p>
                      </div>
                      {!isEditingOrder && (
                        <button
                          type="button"
                          onClick={() => void startOrderEditing()}
                          disabled={editLoading || selectedOrder.status === 'cancelled' || selectedOrder.status === 'refunded' || selectedOrder.status === 'delivered' || selectedOrder.status === 'shipped' || (selectedOrder.shipments ?? []).some((shipment) => shipment.status !== 'pending')}
                          className="h-9 rounded-lg border border-[#ffb69c] px-4 text-[10px] font-bold text-[#ff5a1f] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {editLoading ? 'در حال دریافت...' : 'ویرایش سفارش'}
                        </button>
                      )}
                    </div>
                    {editError && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-[10px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{editError}</p>}
                    {isEditingOrder && (
                      <div className="mt-4 space-y-4">
                        <div>
                          <h4 className="mb-3 text-[10px] font-bold">اطلاعات گیرنده و نشانی</h4>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {([
                              ['recipientName', 'نام گیرنده'],
                              ['mobile', 'شماره موبایل'],
                              ['province', 'استان'],
                              ['city', 'شهر'],
                              ['postalCode', 'کد پستی'],
                              ['label', 'عنوان آدرس'],
                              ['plaque', 'پلاک'],
                              ['unit', 'واحد'],
                            ] as const).map(([field, label]) => (
                              <label key={field} className="space-y-1 text-[9px] text-[#9299a3]">
                                <span>{label}</span>
                                <input
                                  value={editForm[field]}
                                  onChange={(event) => setEditForm((current) => ({ ...current, [field]: event.target.value }))}
                                  className={inputClass}
                                />
                              </label>
                            ))}
                            <label className="space-y-1 text-[9px] text-[#9299a3] sm:col-span-2">
                              <span>نشانی کامل</span>
                              <textarea
                                value={editForm.address}
                                onChange={(event) => setEditForm((current) => ({ ...current, address: event.target.value }))}
                                rows={2}
                                className="w-full rounded-xl border border-[#e5e8ed] bg-white p-3 text-[10px] text-[#343a43] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                              />
                            </label>
                            <label className="space-y-1 text-[9px] text-[#9299a3] sm:col-span-2">
                              <span>یادداشت سفارش</span>
                              <textarea
                                value={editForm.customerNote}
                                onChange={(event) => setEditForm((current) => ({ ...current, customerNote: event.target.value }))}
                                rows={2}
                                maxLength={500}
                                className="w-full rounded-xl border border-[#e5e8ed] bg-white p-3 text-[10px] text-[#343a43] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="border-t border-[#edf0f3] pt-4 dark:border-white/10">
                          <h4 className="mb-1 text-[10px] font-bold">تخصیص اقلام به انبارها</h4>
                          <p className="mb-3 text-[9px] text-[#9299a3]">مجموع تعدادهای تخصیص‌یافته باید با تعداد سفارش هر محصول برابر باشد.</p>
                          <div className="space-y-4">
                            {selectedOrder.items.map((item, itemIndex) => {
                              const rows = allocationDraft[itemIndex] ?? [];
                              const allocatedTotal = rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
                              return (
                                <div key={itemIndex} className="rounded-xl border border-[#e9ebef] p-3 dark:border-white/10">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[10px] font-bold">{item.name}</p>
                                    <span className={'text-[9px] font-semibold ' + (allocatedTotal === item.quantity ? 'text-emerald-600' : 'text-rose-500')}>
                                      تخصیص {formatNumber(allocatedTotal)} از {formatNumber(item.quantity)}
                                    </span>
                                  </div>
                                  <div className="mt-3 space-y-2">
                                    {rows.map((row, rowIndex) => (
                                      <div key={rowIndex} className="flex flex-wrap gap-2">
                                        <select
                                          value={row.warehouseId}
                                          onChange={(event) => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).map((entry, index) => index === rowIndex ? { ...entry, warehouseId: event.target.value } : entry),
                                          }))}
                                          className="h-10 min-w-0 flex-1 rounded-lg border border-[#e5e8ed] bg-white px-2 text-[9px] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                        >
                                          <option value="">انتخاب انبار</option>
                                          {warehouses.map((warehouse) => (
                                            <option key={warehouse._id} value={warehouse._id} disabled={!warehouse.isActive && row.warehouseId !== warehouse._id}>{warehouse.name} · {warehouse.city}{warehouse.isActive ? '' : ' (غیرفعال)'}</option>
                                          ))}
                                        </select>
                                        <input
                                          type="number"
                                          min="1"
                                          step="1"
                                          value={row.quantity}
                                          onChange={(event) => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).map((entry, index) => index === rowIndex ? { ...entry, quantity: event.target.value } : entry),
                                          }))}
                                          className="h-10 w-24 rounded-lg border border-[#e5e8ed] bg-white px-2 text-center text-[10px] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setAllocationDraft((current) => ({
                                            ...current,
                                            [itemIndex]: (current[itemIndex] ?? []).filter((_, index) => index !== rowIndex),
                                          }))}
                                          className="h-10 rounded-lg px-3 text-[9px] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                        >حذف</button>
                                      </div>
                                    ))}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setAllocationDraft((current) => ({
                                      ...current,
                                      [itemIndex]: [...(current[itemIndex] ?? []), { warehouseId: '', quantity: '1' }],
                                    }))}
                                    className="mt-3 text-[9px] font-bold text-[#ff5a1f]"
                                  >+ افزودن انبار</button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-end gap-2 border-t border-[#edf0f3] pt-3 dark:border-white/10">
                          <button type="button" disabled={editSaving} onClick={() => { setIsEditingOrder(false); setEditError(''); }} className="h-10 rounded-lg border border-[#e5e8ed] px-4 text-[10px] font-semibold dark:border-white/10">انصراف</button>
                          <button type="button" disabled={editSaving} onClick={() => void saveOrderEdits()} className="h-10 rounded-lg bg-[#ff5a1f] px-5 text-[10px] font-bold text-white disabled:opacity-50">{editSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</button>
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedOrder.shipments && selectedOrder.shipments.length > 0 && (
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><h3 className="text-xs font-bold">محموله‌های انبارها</h3><p className="mt-1 text-[9px] text-[#9299a3]">هر انبار می‌تواند بخش مربوط به خودش از سفارش را جداگانه ارسال کند.</p></div>
                        <span className="rounded-full bg-[#f3f0e9] px-3 py-1 text-[9px] font-semibold text-[#6c706c] dark:bg-white/[0.06] dark:text-white/55">{formatNumber(selectedOrder.shipments.length)} محموله</span>
                      </div>
                      <div className="mt-4 space-y-3">
                        {selectedOrder.shipments.map((shipment) => (
                          <article key={shipment._id} className="rounded-xl border border-[#e9e5dd] p-3 dark:border-white/10 sm:p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div><p className="text-[11px] font-bold">{shipment.warehouse?.name ?? 'انبار'}</p><p className="mt-1 text-[9px] text-[#9299a3]">{shipment.warehouse?.city}، {shipment.warehouse?.province} · {shipment.warehouse?.code}</p><p className="mt-1 font-mono text-[9px] text-[#9299a3]">{shipment.shipmentNumber}</p></div>
                              <span className={'rounded-full px-3 py-1.5 text-[9px] font-semibold ' + (shipment.status === 'delivered' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : shipment.status === 'shipped' ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300' : shipment.status === 'cancelled' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300')}>
                                {shipment.status === 'delivered' ? 'تحویل‌شده' : shipment.status === 'shipped' ? 'ارسال‌شده' : shipment.status === 'cancelled' ? 'لغوشده' : 'آماده ارسال'}
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {shipment.items.map((item, index) => <span key={index} className="rounded-lg bg-[#f5f3ed] px-2.5 py-1.5 text-[9px] text-[#676d69] dark:bg-white/[0.05] dark:text-white/60">{item.product?.name ?? 'کالا'} × {formatNumber(item.quantity)}</span>)}
                            </div>
                            {shipment.status !== 'delivered' && shipment.status !== 'cancelled' && (
                              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                                <input
                                  value={shipmentTrackingCodes[shipment._id] ?? shipment.trackingCode ?? ''}
                                  onChange={(event) => setShipmentTrackingCodes((current) => ({ ...current, [shipment._id]: event.target.value }))}
                                  placeholder="کد رهگیری (اختیاری)"
                                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#e5e8ed] bg-white px-3 text-[10px] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1c2028] dark:text-white"
                                />
                                <button
                                  type="button"
                                  disabled={statusSaving}
                                  onClick={() => void updateShipment(shipment, shipment.status === 'pending' ? 'shipped' : 'delivered')}
                                  className="h-10 shrink-0 rounded-lg bg-[#ff5a1f] px-4 text-[10px] font-bold text-white disabled:opacity-50"
                                >
                                  {statusSaving ? 'در حال ثبت...' : shipment.status === 'pending' ? 'ثبت ارسال محموله' : 'ثبت تحویل محموله'}
                                </button>
                              </div>
                            )}
                            {shipment.trackingCode && <p className="mt-2 text-[9px] text-[#9299a3]">کد رهگیری: <b className="font-mono">{shipment.trackingCode}</b></p>}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                    <h3 className="text-xs font-bold">اقلام سفارش</h3>
                    <div className="mt-3 divide-y divide-[#edf0f3] dark:divide-white/10">
                      {selectedOrder.items.map((item, index) => (
                        <div key={index} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold">{item.name}</p>
                            <p className="mt-1 text-[9px] text-[#9299a3]">
                              کد کالا: {item.productCode}{item.variant?.name ? ' · ' + item.variant.name : ''}{item.variant?.sku ? ' · ' + item.variant.sku : ''}
                            </p>
                            {item.variant?.attributes?.length > 0 && (
                              <p className="mt-1 text-[9px] text-[#9299a3]">
                                {item.variant.attributes.map((attribute) => attribute.name + ': ' + attribute.value).join('، ')}
                              </p>
                            )}
                          </div>
                          <div className="text-left">
                            <p className="text-[10px] font-bold">{formatMoney(item.lineTotal)}</p>
                            <p className="mt-1 text-[9px] text-[#9299a3]">{formatNumber(item.quantity)} × {formatMoney(item.unitPrice)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <h3 className="text-xs font-bold">نشانی تحویل</h3>
                      <p className="mt-3 text-[10px] font-semibold">{selectedOrder.shippingAddress.recipientName}</p>
                      <p className="mt-1 text-[10px] text-[#9299a3]">{selectedOrder.shippingAddress.mobile}</p>
                      <p className="mt-2 text-[10px] leading-6 text-[#737c88] dark:text-white/65">{selectedOrder.shippingAddress.province}، {selectedOrder.shippingAddress.city}، {selectedOrder.shippingAddress.address}</p>
                      <p className="mt-1 text-[9px] text-[#9299a3]">پلاک: {selectedOrder.shippingAddress.plaque || '—'} · واحد: {selectedOrder.shippingAddress.unit || '—'} · کد پستی: {selectedOrder.shippingAddress.postalCode}</p>
                    </div>
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <h3 className="text-xs font-bold">اطلاعات پرداخت</h3>
                      <div className="mt-3 space-y-2 text-[10px]">
                        <div className="flex justify-between gap-2"><span className="text-[#9299a3]">درگاه پرداخت</span><span>{selectedOrder.payment.provider}</span></div>
                        <div className="flex justify-between gap-2"><span className="text-[#9299a3]">وضعیت</span><span>{paymentLabels[selectedOrder.payment.status]}</span></div>
                        <div className="flex justify-between gap-2"><span className="text-[#9299a3]">تاریخ پرداخت</span><span>{selectedOrder.payment.paidAt ? formatDate(selectedOrder.payment.paidAt) : '—'}</span></div>
                        <div className="border-t border-[#edf0f3] pt-2 dark:border-white/10">
                          <p className="text-[#9299a3]">شناسه تراکنش</p>
                          <p className="mt-1 break-all font-mono text-[9px]">{selectedOrder.payment.transactionId || 'ثبت نشده'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {selectedOrder.paymentAttempts && selectedOrder.paymentAttempts.length > 0 && (
                    <section className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <h3 className="text-xs font-bold">سوابق درخواست‌های پرداخت</h3>
                      <div className="mt-3 space-y-3">
                        {selectedOrder.paymentAttempts.map((attempt) => (
                          <article key={attempt._id} className="rounded-xl border border-[#edf0f3] p-3 dark:border-white/10">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-bold">{attempt.methodSnapshot.name}</p>
                                <p className="mt-1 text-[9px] text-[#9299a3]">{attempt.currency === 'TOMAN' ? formatMoney(Number(attempt.amount)) : attempt.amount + ' USDT'} · {formatDate(attempt.createdAt)}</p>
                              </div>
                              <span className="rounded-full bg-[#f3f0e9] px-2.5 py-1 text-[9px] dark:bg-white/[0.06]">
                                {attempt.status === 'paid' ? 'پرداخت تأییدشده' : attempt.status === 'processing' ? 'منتظر بررسی مدیر' : attempt.status === 'pending' ? 'منتظر اقدام مشتری' : attempt.status === 'rejected' ? 'ردشده' : attempt.status === 'refunded' ? 'مستردشده' : 'ناموفق'}
                              </span>
                            </div>
                            {attempt.methodSnapshot.type === 'bank_transfer' && (
                              attempt.proofUrl ? (
                                <div className="mt-3 overflow-hidden rounded-lg border border-[#e9ebef] dark:border-white/10">
                                  <div className="flex items-center justify-between gap-2 bg-[#f7f8fa] px-3 py-2 text-[9px] dark:bg-white/[0.04]">
                                    <span className="font-semibold">رسید بارگذاری‌شده</span>
                                    <a href={'/api/admin/payments/attempts/' + attempt._id + '/proof'} target="_blank" rel="noreferrer" className="font-bold text-[#ff5a1f]">باز کردن در پنجره جدید</a>
                                  </div>
                                  <iframe title={'رسید پرداخت ' + attempt._id} src={'/api/admin/payments/attempts/' + attempt._id + '/proof'} className="h-72 w-full bg-white" />
                                </div>
                              ) : (
                                <p className="mt-3 rounded-lg bg-amber-50 p-2 text-[9px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">مشتری هنوز رسید پرداخت را بارگذاری نکرده است؛ این درخواست قابل تأیید نیست.</p>
                              )
                            )}
                            {attempt.methodSnapshot.type === 'crypto' && (
                              <p className="mt-2 break-all text-[9px] text-[#777] dark:text-white/55" dir="ltr">شبکه: {attempt.network || '—'} · TXID: {attempt.txid || 'ثبت نشده'}</p>
                            )}
                          </article>
                        ))}
                      </div>
                    </section>
                  )}

                  </div>}
                </div>
              )}
            </div>

            <footer className="flex shrink-0 justify-end border-t border-[#e9ebef] px-5 py-3 dark:border-white/10 sm:px-7">
              <button type="button" onClick={closeModal} disabled={statusSaving || editSaving} className="h-10 rounded-xl bg-[#252a31] px-6 text-[10px] font-semibold text-white transition hover:bg-[#11151c] disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/15">بستن</button>
            </footer>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
