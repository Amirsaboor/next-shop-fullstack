'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type UserRole = 'customer' | 'admin' | 'super_admin';

type UserFormValues = {
  firstName: string;
  lastName: string;
  username: string;
  mobile: string;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
};

type User = {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  mobile: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
};


type UserAddress = {
  _id: string;
  label: string;
  recipientName: string;
  mobile: string;
  province: string;
  city: string;
  postalCode: string;
  address: string;
  plaque: string;
  unit: string;
  isDefault: boolean;
};

type CartProduct = {
  _id: string;
  name: string;
  productCode: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  hasVariants: boolean;
  variants: { _id: string; name: string; sku: string; price: number }[];
};

type UserCartItem = {
  _id: string;
  product: CartProduct | null;
  variantId: string | null;
  quantity: number;
};

type UserDetails = {
  user: User & { updatedAt: string };
  addresses: UserAddress[];
  cart: {
    items: UserCartItem[];
    itemCount: number;
    updatedAt: string | null;
  };
  orderStats: {
    totalOrders: number;
    deliveredOrders: number;
    totalPaidAmount: number;
    currency: string;
    latestOrder: {
      orderNumber: string;
      status: string;
      total: number;
      currency: string;
      createdAt: string;
    } | null;
  };
};

type UserOrder = {
  _id: string;
  orderNumber: string;
  shippingAddress: {
    label: string;
    recipientName: string;
    mobile: string;
    province: string;
    city: string;
    postalCode: string;
    address: string;
    plaque: string;
    unit: string;
  };
  items: {
    productCode: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    variant: { name: string | null; sku: string | null };
  }[];
  subtotal: number;
  shippingCost: number;
  discount: number;
  total: number;
  currency: string;
  status: string;
  payment: {
    provider: string;
    status: string;
    transactionId: string;
    paidAt: string | null;
  };
  createdAt: string;
};

const orderStatusLabels: Record<string, string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  processing: 'در حال پردازش',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'مرجوع‌شده',
};

const paymentStatusLabels: Record<string, string> = {
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت موفق',
  failed: 'ناموفق',
  cancelled: 'لغوشده',
  refunded: 'مستردشده',
};

const formatMoney = (value: number) =>
  `${new Intl.NumberFormat('fa-IR').format(value)} تومان`;

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const roleLabels: Record<UserRole, string> = {
  customer: 'مشتری',
  admin: 'مدیر',
  super_admin: 'مدیر ارشد',
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));

const formatNumber = (value: number) =>
  new Intl.NumberFormat('fa-IR').format(value);

export default function UsersPage() {
  const requestClient = useRequestClient();

  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'all' | UserRole>('all');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'account' | 'addresses' | 'cart' | 'orders'>('overview');
  const [userDetails, setUserDetails] = useState<UserDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [ordersPagination, setOrdersPagination] = useState<Pagination | null>(null);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersReloadKey, setOrdersReloadKey] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [modalMode, setModalMode] = useState<'view' | 'create' | 'edit' | null>(null);
  const [canManageSuperAdmins, setCanManageSuperAdmins] = useState(false);
  const [currentAdminId, setCurrentAdminId] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [formValues, setFormValues] = useState<UserFormValues>({
    firstName: '', lastName: '', username: '', mobile: '', email: '', password: '', role: 'customer', isActive: true,
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let isCurrent = true;

    async function loadUsers() {
      setIsLoading(true);
      setError('');

      const params = new URLSearchParams({
        page: String(page),
        limit: '12',
        search,
        role,
        status,
      });

      try {
        const response = await requestClient<User[]>({
          url: `/api/admin/users?${params.toString()}`,
          errorTitle: 'دریافت فهرست کاربران',
        });

        if (!isCurrent) return;

        if (!response) {
          setUsers([]);
          setError('دریافت اطلاعات کاربران با مشکل مواجه شد.');
          return;
        }

        setUsers(response.data ?? []);
        setPagination(response.pagination as Pagination);
        const permissions = response.permissions as {
          canManageSuperAdmins?: boolean;
          currentAdminId?: string;
        } | undefined;
        setCanManageSuperAdmins(permissions?.canManageSuperAdmins === true);
        setCurrentAdminId(permissions?.currentAdminId ?? '');
      } catch {
        if (!isCurrent) return;
        setUsers([]);
        setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    void loadUsers();

    return () => {
      isCurrent = false;
    };
  }, [requestClient, page, search, role, status, reloadKey]);


  useEffect(() => {
    if (!selected) {
      setUserDetails(null);
      setDetailsError('');
      return;
    }

    const selectedUserId = selected._id;
    let isCurrent = true;

    async function loadUserDetails() {
      setDetailsLoading(true);
      setDetailsError('');

      try {
        const response = await requestClient<UserDetails>({
          url: `/api/admin/users/${selectedUserId}`,
          errorTitle: 'دریافت جزئیات کاربر',
        });

        if (!isCurrent) return;

        if (!response?.data) {
          setDetailsError('جزئیات کاربر دریافت نشد.');
          return;
        }

        setUserDetails(response.data);
      } catch {
        if (isCurrent) setDetailsError('در دریافت جزئیات کاربر خطایی رخ داد.');
      } finally {
        if (isCurrent) setDetailsLoading(false);
      }
    }

    void loadUserDetails();

    return () => {
      isCurrent = false;
    };
  }, [requestClient, selected]);

  useEffect(() => {
    if (!selected || selected.role !== 'customer' || activeTab !== 'orders') return;

    const selectedUserId = selected._id;
    let isCurrent = true;

    async function loadUserOrders() {
      setOrdersLoading(true);
      setOrdersError('');

      try {
        const params = new URLSearchParams({
          page: String(ordersPage),
          limit: '5',
        });
        const response = await requestClient<UserOrder[]>({
          url: `/api/admin/users/${selectedUserId}/orders?${params.toString()}`,
          errorTitle: 'دریافت سفارش‌های کاربر',
        });

        if (!isCurrent) return;

        if (!response) {
          setOrdersError('سفارش‌های کاربر دریافت نشد.');
          return;
        }

        setOrders(response.data ?? []);
        setOrdersPagination(response.pagination as Pagination);
      } catch {
        if (isCurrent) setOrdersError('در دریافت سفارش‌ها خطایی رخ داد.');
      } finally {
        if (isCurrent) setOrdersLoading(false);
      }
    }

    void loadUserOrders();

    return () => {
      isCurrent = false;
    };
  }, [requestClient, selected, activeTab, ordersPage, ordersReloadKey]);

  const resetFilters = () => {
    setSearch('');
    setRole('all');
    setStatus('all');
    setPage(1);
  };

  const detailTabs = selected?.role === 'customer'
    ? [
        ['overview', 'نمای کلی'],
        ['account', 'اطلاعات حساب'],
        ['addresses', 'آدرس‌ها'],
        ['cart', 'سبد خرید'],
        ['orders', 'سفارش‌ها'],
      ] as const
    : [
        ['overview', 'نمای کلی'],
        ['account', 'اطلاعات حساب'],
      ] as const;

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3] dark:text-white/40">
            <Link href="/admin" className="hover:text-[#ff5a1f]">
              داشبورد
            </Link>
            <span>/</span>
            <span className="text-[#ff5a1f]">کاربران</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">
            مدیریت کاربران
          </h1>
          <p className="mt-2 text-xs text-[#8d949e] dark:text-white/45">
            اطلاعات حساب‌ها، نقش‌ها و وضعیت کاربران فروشگاه.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageSuperAdmins && (
<button
            type="button"
            onClick={() => {
              setSelected(null);
              setFormValues({ firstName: '', lastName: '', username: '', mobile: '', email: '', password: '', role: 'customer', isActive: true });
              setFormError('');
              setModalMode('create');
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-[10px] font-bold text-white transition hover:bg-[#ed4d16]"
          >
            <AppIcon name="plus" size={15} />
            افزودن کاربر
          </button>
          )}
          <div className="rounded-xl border border-[#e8eaee] bg-white/70 px-4 py-2.5 text-[11px] text-[#657080] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65">
          تعداد کل کاربران:
          <strong className="mr-2 text-[#ff5a1f]">{formatNumber(pagination.total)}</strong>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-white/85 bg-white/70 p-4 shadow-[0_8px_30px_rgba(18,20,23,.045)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#20242c]/70 sm:p-5">
        <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#252a31] dark:text-white">
              فهرست کاربران
            </h2>
            <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
              جست‌وجو بر اساس نام، نام کاربری، موبایل یا ایمیل
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:flex">
            <div className="relative">
              <AppIcon
                name="search"
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9aa1ad]"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="جست‌وجوی کاربر..."
                className="h-10 w-full rounded-xl border border-[#e8eaee] bg-white/75 pr-9 pl-3 text-[10px] outline-none transition focus:border-[#ff9b78] dark:border-white/10 dark:bg-white/[0.04] dark:text-white sm:w-60"
              />
            </div>

            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value as 'all' | UserRole);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#e8eaee] bg-white/75 px-3 text-[10px] text-[#69717d] outline-none dark:border-white/10 dark:bg-[#20242c] dark:text-white"
            >
              <option value="all">همه نقش‌ها</option>
              <option value="customer">مشتری</option>
              <option value="admin">مدیر</option>
              <option value="super_admin">مدیر ارشد</option>
            </select>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#e8eaee] bg-white/75 px-3 text-[10px] text-[#69717d] outline-none dark:border-white/10 dark:bg-[#20242c] dark:text-white"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>

            <button
              type="button"
              onClick={resetFilters}
              className="h-10 rounded-xl bg-[#252a31] px-4 text-[10px] font-semibold text-white transition hover:bg-[#11151c] dark:bg-white/10 dark:hover:bg-white/15"
            >
              پاک‌سازی فیلترها
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-separate border-spacing-0 text-right">
            <thead>
              <tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035] dark:text-white/40">
                {[
                  'کاربر',
                  'نام کاربری',
                  'ایمیل',
                  'تاریخ عضویت',
                  'نقش',
                  'وضعیت',
                  'جزئیات',
                ].map((label) => (
                  <th
                    key={label}
                    className="border-y border-[#edf0f3] px-4 py-3 font-semibold first:rounded-r-lg last:rounded-l-lg dark:border-white/[0.06]"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    {Array.from({ length: 7 }).map((__, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="border-b border-[#f0f1f3] px-4 py-5 dark:border-white/[0.06]"
                      >
                        <div className="h-3 animate-pulse rounded bg-[#eceff2] dark:bg-white/10" />
                      </td>
                    ))}
                  </tr>
                ))}

              {!isLoading &&
                users.map((user, index) => (
                  <tr
                    key={user._id}
                    onClick={() => {
                      setDeleteConfirm(false);
                      setDeleteError('');
                      setSelected(user);
                      setModalMode('view');
                      setActiveTab('overview');
                      setOrdersPage(1);
                      setOrders([]);
                      setOrdersPagination(null);
                    }}
                    className="cursor-pointer text-[11px] transition hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]"
                  >
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            index % 3 === 0
                              ? 'bg-[#fff0e9] text-[#ff5a1f]'
                              : index % 3 === 1
                                ? 'bg-[#eef2ff] text-[#6574c9]'
                                : 'bg-[#eff7f5] text-[#4a9280]'
                          }`}
                        >
                          {user.firstName.slice(0, 1)}
                        </span>
                        <div>
                          <p className="font-bold text-[#343a43] dark:text-white/85">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="mt-1 text-[9px] text-[#a0a6af]">{user.mobile}</p>
                        </div>
                      </div>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 font-mono text-[10px] text-[#7e8792] dark:border-white/[0.06] dark:text-white/45">
                      {user.username}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 text-[10px] text-[#818995] dark:border-white/[0.06] dark:text-white/50">
                      {user.email}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 text-[10px] text-[#818995] dark:border-white/[0.06] dark:text-white/50">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-600 dark:bg-white/[0.07] dark:text-white/60">
                        {roleLabels[user.role]}
                      </span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${
                          user.isActive
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                        }`}
                      >
                        {user.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </td>
                    <td className="border-b border-[#f0f1f3] px-4 py-3.5 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setDeleteConfirm(false);
                          setDeleteError('');
                          setSelected(user);
                          setModalMode('view');
                          setActiveTab('overview');
                          setOrdersPage(1);
                          setOrders([]);
                          setOrdersPagination(null);
                        }}
                        className="rounded-lg border border-[#e8eaee] px-3 py-2 text-[9px] font-semibold text-[#68717d] transition hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/60"
                      >
                        مشاهده
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {!isLoading && error && (
            <div className="py-12 text-center">
              <p className="text-xs font-semibold text-rose-500">{error}</p>
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="mt-3 text-[10px] font-semibold text-[#ff5a1f]"
              >
                تلاش مجدد
              </button>
            </div>
          )}

          {!isLoading && !error && users.length === 0 && (
            <div className="py-14 text-center">
              <AppIcon name="search" size={30} className="text-[#c4c9d1]" />
              <p className="mt-3 text-xs font-semibold text-[#68717d] dark:text-white/60">
                کاربری با این مشخصات پیدا نشد.
              </p>
              <p className="mt-1 text-[10px] text-[#a0a6af]">
                عبارت جست‌وجو یا فیلترها را تغییر دهید.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[#edf0f3] pt-4 text-[10px] text-[#9299a3] dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between">
          <span>
            نمایش {formatNumber(users.length)} کاربر از {formatNumber(pagination.total)} کاربر
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!pagination.hasPreviousPage || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="h-8 rounded-lg border border-[#e8eaee] px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10"
            >
              قبلی
            </button>
            <span className="px-2">
              صفحه {formatNumber(pagination.page)} از {formatNumber(pagination.totalPages)}
            </span>
            <button
              type="button"
              disabled={!pagination.hasNextPage || isLoading}
              onClick={() => setPage((current) => current + 1)}
              className="h-8 rounded-lg border border-[#e8eaee] px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10"
            >
              بعدی
            </button>
          </div>
        </div>
      </section>

      {modalMode !== null && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/60 p-2 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalMode(null);
              setSelected(null);
              setDeleteConfirm(false);
              setDeleteError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            className="my-auto max-h-[calc(100dvh-1rem)] w-full max-w-4xl overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border border-white/70 bg-[#f8f9fb] p-3 text-[#17191d] shadow-2xl dark:border-white/10 dark:bg-[#1c2028] dark:text-white sm:max-h-[92vh] sm:rounded-3xl sm:p-5 md:p-7"
          >
            <div className="relative flex flex-col items-stretch gap-3 border-b border-[#e9ebef] pb-4 pl-10 dark:border-white/10 sm:flex-row sm:items-start sm:justify-between sm:gap-3 sm:pb-5 sm:pl-10">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0e9] text-lg font-bold text-[#ff5a1f]">
                  {modalMode === 'create' ? '＋' : selected?.firstName.slice(0, 1)}
                </span>
                <div>
                  <p className="text-[10px] text-[#9299a3]">{modalMode === 'create' ? 'حساب کاربری جدید' : modalMode === 'edit' ? 'ویرایش اطلاعات کاربر' : 'پروفایل کاربر'}</p>
                  <h2 id="user-modal-title" className="mt-1 text-lg font-extrabold">
                    {modalMode === 'create' ? 'افزودن کاربر' : selected ? `${selected.firstName} ${selected.lastName}` : ''}
                  </h2>
                  {selected && <p className="mt-1 text-[10px] text-[#9299a3]">@{selected.username}</p>}
                </div>
              </div>
              <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
                {modalMode === 'view' && selected && selected._id !== currentAdminId &&
                  canManageSuperAdmins && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setDeleteConfirm(true);
                      }}
                      className="flex-1 whitespace-nowrap rounded-xl border border-rose-200 px-3 py-2.5 text-center text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/20 dark:text-rose-400 dark:hover:bg-rose-500/10 sm:flex-none sm:px-4"
                    >
                      حذف کاربر
                    </button>
                  )}
                {modalMode === 'view' && selected && userDetails &&
                  (selected.role === 'customer' || canManageSuperAdmins) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormValues({
                        firstName: userDetails.user.firstName,
                        lastName: userDetails.user.lastName,
                        username: userDetails.user.username,
                        mobile: userDetails.user.mobile,
                        email: userDetails.user.email,
                        password: '',
                        role: userDetails.user.role,
                        isActive: userDetails.user.isActive,
                      });
                      setFormError('');
                      setDeleteConfirm(false);
                      setDeleteError('');
                      setModalMode('edit');
                    }}
                    className="flex-1 whitespace-nowrap rounded-xl bg-[#ff5a1f] px-3 py-2.5 text-center text-[10px] font-semibold text-white sm:flex-none sm:px-4"
                  >ویرایش</button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalMode(null);
                  setSelected(null);
                  setDeleteConfirm(false);
                  setDeleteError('');
                }}
                aria-label="بستن"
                className="absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full text-2xl font-semibold leading-none text-rose-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
              >
                ×
              </button>
              </div>

            {modalMode === 'view' && deleteConfirm && selected && (
              <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/20 dark:bg-rose-500/[0.07]">
                <p className="text-sm font-bold text-rose-700 dark:text-rose-300">حذف حساب کاربر</p>
                <p className="mt-2 text-xs leading-6 text-rose-700/80 dark:text-rose-200/75">
                  حساب «{selected.firstName} {selected.lastName}» از فهرست کاربران خارج و غیرفعال می‌شود.
                  سفارش‌ها و سوابق این کاربر حذف نخواهند شد.
                </p>
                {deleteError && <p className="mt-3 text-xs text-rose-600 dark:text-rose-300">{deleteError}</p>}
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={() => setDeleteConfirm(false)}
                    className="rounded-xl border border-rose-200 px-4 py-2 text-[10px] font-semibold text-rose-700 disabled:opacity-50 dark:border-white/10 dark:text-white/70"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={async () => {
                      setDeleteLoading(true);
                      setDeleteError('');
                      try {
                        const response = await requestClient<{ id: string; deletedAt: string }>({
                          method: 'delete',
                          url: `/api/admin/users/${selected._id}`,
                          errorTitle: 'حذف کاربر',
                          successMessage: 'حساب کاربر غیرفعال شد',
                        });
                        if (!response?.data) throw new Error('حذف کاربر انجام نشد.');
                        setDeleteConfirm(false);
                        setModalMode(null);
                        setSelected(null);
                        setUserDetails(null);
                        setReloadKey((current) => current + 1);
                      } catch (error) {
                        setDeleteError(error instanceof Error ? error.message : 'در حذف کاربر خطایی رخ داد.');
                      } finally {
                        setDeleteLoading(false);
                      }
                    }}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-[10px] font-semibold text-white disabled:opacity-50"
                  >
                    {deleteLoading ? 'در حال حذف...' : 'تأیید حذف'}
                  </button>
                </div>
              </div>
            )}

            {modalMode === 'view' && (
            <>
            <div className="-mx-1 mt-4 flex flex-nowrap gap-2 overflow-x-auto overscroll-x-contain border-b border-[#e9ebef] px-1 pb-3 dark:border-white/10 sm:mt-5 sm:flex-wrap sm:overflow-visible sm:pb-4">
              {detailTabs.map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-semibold transition-colors sm:px-4 ${
                    activeTab === tab
                      ? 'bg-[#ff5a1f] text-white hover:!bg-[#e94d16] hover:!text-white'
                      : 'bg-white text-[#737c88] hover:!bg-[#fff0e9] hover:!text-[#737c88] dark:bg-white/[0.05] dark:text-white/65 dark:hover:!bg-[#3a2a24] dark:hover:!text-[#ff9b78]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {detailsLoading && (
              <div className="grid grid-cols-1 gap-3 py-8 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-20 animate-pulse rounded-2xl bg-[#e9edf1] dark:bg-white/10" />
                ))}
              </div>
            )}

            {!detailsLoading && detailsError && (
              <div className="py-12 text-center">
                <p className="text-xs font-semibold text-rose-500">{detailsError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelected((current) => current ? { ...current } : null);
                    setActiveTab('overview');
                  }}
                  className="mt-3 text-[10px] font-semibold text-[#ff5a1f]"
                >
                  بستن و باز کردن مجدد
                </button>
              </div>
            )}

            {!detailsLoading && !detailsError && userDetails && (
              <div className="pt-5">
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {[
                        ['تعداد سفارش‌ها', formatNumber(userDetails.orderStats.totalOrders)],
                        ['سفارش‌های تحویل‌شده', formatNumber(userDetails.orderStats.deliveredOrders)],
                        ['مجموع پرداخت موفق', formatMoney(userDetails.orderStats.totalPaidAmount)],
                        ['تعداد اقلام سبد', formatNumber(userDetails.cart.itemCount)],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                          <p className="text-[9px] text-[#9299a3]">{label}</p>
                          <p className="mt-2 break-words text-sm font-extrabold">{value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                      <p className="text-[10px] font-bold">آخرین سفارش</p>
                      {userDetails.orderStats.latestOrder ? (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[10px]">
                          <span>{userDetails.orderStats.latestOrder.orderNumber}</span>
                          <span>{orderStatusLabels[userDetails.orderStats.latestOrder.status] ?? userDetails.orderStats.latestOrder.status}</span>
                          <strong>{formatMoney(userDetails.orderStats.latestOrder.total)}</strong>
                          <span className="text-[#9299a3]">{formatDate(userDetails.orderStats.latestOrder.createdAt)}</span>
                        </div>
                      ) : (
                        <p className="mt-3 text-[10px] text-[#9299a3]">این کاربر هنوز سفارشی ثبت نکرده است.</p>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'account' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      ['نام', userDetails.user.firstName],
                      ['نام خانوادگی', userDetails.user.lastName],
                      ['نام کاربری', userDetails.user.username],
                      ['شماره موبایل', userDetails.user.mobile],
                      ['ایمیل', userDetails.user.email],
                      ['نقش', roleLabels[userDetails.user.role]],
                      ['وضعیت حساب', userDetails.user.isActive ? 'فعال' : 'غیرفعال'],
                      ['تاریخ ایجاد', formatDate(userDetails.user.createdAt)],
                      ['آخرین بروزرسانی', formatDate(userDetails.user.updatedAt)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                        <p className="text-[9px] text-[#9299a3]">{label}</p>
                        <p className="mt-2 break-words text-xs font-bold">{value}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'addresses' && (
                  <div className="space-y-3">
                    {userDetails.addresses.length ? userDetails.addresses.map((address) => (
                      <div key={address._id} className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-bold">{address.label}</h3>
                          {address.isDefault && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">آدرس پیش‌فرض</span>}
                        </div>
                        <p className="mt-3 text-[10px] leading-6 text-[#737c88] dark:text-white/65">{address.province}، {address.city}، {address.address}</p>
                        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[9px] text-[#9299a3]">
                          <span>گیرنده: {address.recipientName}</span>
                          <span>موبایل: {address.mobile}</span>
                          <span>کد پستی: {address.postalCode}</span>
                          <span>پلاک: {address.plaque || '—'}</span>
                          <span>واحد: {address.unit || '—'}</span>
                        </div>
                      </div>
                    )) : <p className="py-10 text-center text-xs text-[#9299a3]">برای این کاربر آدرسی ثبت نشده است.</p>}
                  </div>
                )}

                {activeTab === 'cart' && (
                  <div className="space-y-3">
                    {userDetails.cart.items.length ? userDetails.cart.items.map((item) => (
                      <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                        <div>
                          <p className="text-xs font-bold">{item.product?.name ?? 'محصول حذف‌شده'}</p>
                          <p className="mt-1 text-[9px] text-[#9299a3]">{item.product?.productCode ?? '—'}{item.variantId ? ` · شناسه تنوع: ${item.variantId}` : ''}</p>
                        </div>
                        <div className="text-left">
                          <p className="text-[10px] font-bold">{item.product ? formatMoney(item.product.price) : '—'}</p>
                          <p className="mt-1 text-[9px] text-[#9299a3]">تعداد: {formatNumber(item.quantity)}</p>
                        </div>
                      </div>
                    )) : <p className="py-10 text-center text-xs text-[#9299a3]">سبد خرید این کاربر خالی است.</p>}
                  </div>
                )}

                {activeTab === 'orders' && (
                  <div className="space-y-3">
                    {ordersLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-24 animate-pulse rounded-2xl bg-[#e9edf1] dark:bg-white/10" />)}</div>}
                    {!ordersLoading && ordersError && (
                      <div className="py-8 text-center">
                        <p className="text-xs text-rose-500">{ordersError}</p>
                        <button type="button" onClick={() => setOrdersReloadKey((current) => current + 1)} className="mt-3 text-[10px] text-[#ff5a1f]">تلاش مجدد</button>
                      </div>
                    )}
                    {!ordersLoading && !ordersError && orders.length === 0 && (
                      <p className="py-10 text-center text-xs text-[#9299a3]">سفارشی برای نمایش وجود ندارد.</p>
                    )}
                    {!ordersLoading && !ordersError && orders.map((order) => (
                      <div key={order._id} className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0f3] pb-3 dark:border-white/10">
                          <div>
                            <p className="text-xs font-bold">{order.orderNumber}</p>
                            <p className="mt-1 text-[9px] text-[#9299a3]">{formatDate(order.createdAt)}</p>
                          </div>
                          <span className="rounded-full bg-[#fff0e9] px-3 py-1.5 text-[9px] font-semibold text-[#ff5a1f]">{orderStatusLabels[order.status] ?? order.status}</span>
                        </div>
                        <div className="mt-3 space-y-2">
                          {order.items.map((item, index) => (
                            <div key={index} className="flex flex-wrap justify-between gap-2 text-[10px]">
                              <span>{item.name} × {formatNumber(item.quantity)}{item.variant?.name ? ` · ${item.variant.name}` : ''}</span>
                              <span className="font-semibold">{formatMoney(item.lineTotal)}</span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 rounded-xl bg-[#f7f8fa] p-3 text-[9px] leading-6 text-[#737c88] dark:bg-white/[0.035] dark:text-white/60">
                          <p className="font-bold text-[#454c56] dark:text-white/75">نشانی ارسال: {order.shippingAddress.recipientName} · {order.shippingAddress.mobile}</p>
                          <p>{order.shippingAddress.province}، {order.shippingAddress.city}، {order.shippingAddress.address}</p>
                          <p>کد پستی: {order.shippingAddress.postalCode} · پلاک: {order.shippingAddress.plaque || '—'} · واحد: {order.shippingAddress.unit || '—'}</p>
                        </div>
                        <div className="mt-3 space-y-2 border-t border-[#edf0f3] pt-3 text-[10px] dark:border-white/10">
                          <div className="flex justify-between gap-2"><span className="text-[#9299a3]">جمع محصولات</span><span>{formatMoney(order.subtotal)}</span></div>
                          <div className="flex justify-between gap-2"><span className="text-[#9299a3]">هزینه ارسال</span><span>{formatMoney(order.shippingCost)}</span></div>
                          <div className="flex justify-between gap-2"><span className="text-[#9299a3]">تخفیف</span><span>{formatMoney(order.discount)}</span></div>
                          <div className="flex flex-wrap justify-between gap-2 border-t border-[#edf0f3] pt-2 dark:border-white/10">
                            <span className="text-[#9299a3]">پرداخت: {paymentStatusLabels[order.payment.status] ?? order.payment.status}</span>
                            <strong>{formatMoney(order.total)}</strong>
                          </div>
                          {order.payment.transactionId && <p className="break-all text-[9px] text-[#9299a3]">شناسه تراکنش: {order.payment.transactionId}</p>}
                        </div>
                      </div>
                    ))}
                    {!ordersLoading && ordersPagination && ordersPagination.totalPages > 1 && (
                      <div className="flex items-center justify-between pt-2 text-[10px] text-[#9299a3]">
                        <button type="button" disabled={!ordersPagination.hasPreviousPage} onClick={() => setOrdersPage((current) => Math.max(1, current - 1))} className="rounded-lg border border-[#e8eaee] px-3 py-2 disabled:opacity-40 dark:border-white/10">قبلی</button>
                        <span>صفحه {formatNumber(ordersPagination.page)} از {formatNumber(ordersPagination.totalPages)}</span>
                        <button type="button" disabled={!ordersPagination.hasNextPage} onClick={() => setOrdersPage((current) => current + 1)} className="rounded-lg border border-[#e8eaee] px-3 py-2 disabled:opacity-40 dark:border-white/10">بعدی</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            </>
            )}

            {(modalMode === 'create' || modalMode === 'edit') && (
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  setFormLoading(true);
                  setFormError('');
                  try {
                    const isCreate = modalMode === 'create';
                    const payload = {
                      firstName: formValues.firstName,
                      lastName: formValues.lastName,
                      username: formValues.username,
                      mobile: formValues.mobile,
                      email: formValues.email,
                      ...(canManageSuperAdmins ? { role: formValues.role } : {}),
                      ...(!isCreate ? { isActive: formValues.isActive } : {}),
                      ...(isCreate ? { password: formValues.password } : {}),
                    };
                    const response = await requestClient<User>({
                      method: isCreate ? 'post' : 'put',
                      url: isCreate ? '/api/admin/users' : `/api/admin/users/${selected?._id}`,
                      data: payload,
                      errorTitle: isCreate ? 'ایجاد کاربر' : 'ویرایش کاربر',
                      successMessage: isCreate ? 'کاربر جدید ایجاد شد' : 'اطلاعات کاربر ویرایش شد',
                    });
                    if (!response?.data) throw new Error('عملیات با موفقیت انجام نشد.');
                    if (isCreate) {
                      setModalMode(null);
                      setSelected(null);
                      setPage(1);
                      setReloadKey((current) => current + 1);
                    } else {
                      const updatedUser = response.data;
                      setSelected(updatedUser);
                      setUserDetails((current) => current ? { ...current, user: { ...current.user, ...updatedUser } } : current);
                      setModalMode('view');
                      setReloadKey((current) => current + 1);
                    }
                  } catch (error) {
                    setFormError(error instanceof Error ? error.message : 'در ذخیره اطلاعات خطایی رخ داد.');
                  } finally {
                    setFormLoading(false);
                  }
                }}
                className="mt-6 space-y-5"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {([
                    ['firstName', 'نام', 'نام کاربر', 'text'],
                    ['lastName', 'نام خانوادگی', 'نام خانوادگی کاربر', 'text'],
                    ['username', 'نام کاربری', 'مثلاً amir.saboor', 'text'],
                    ['mobile', 'شماره موبایل', '0912xxxxxxx', 'tel'],
                    ['email', 'ایمیل', 'name@example.com', 'email'],
                  ] as const).map(([field, label, placeholder, type]) => (
                    <label key={field} className="block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/65">
                      {label}<span className="mr-1 text-rose-500">*</span>
                      <input
                        type={type}
                        required
                        value={formValues[field]}
                        onChange={(event) => setFormValues((current) => ({ ...current, [field]: event.target.value }))}
                        placeholder={placeholder}
                        className="h-11 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-xs font-normal text-[#252a31] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                      />
                    </label>
                  ))}
                  {modalMode === 'create' && (
                    <label className="block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/65">
                      رمز عبور
                      <input
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        value={formValues.password}
                        onChange={(event) => setFormValues((current) => ({ ...current, password: event.target.value }))}
                        placeholder="حداقل ۸ کاراکتر"
                        autoComplete="new-password"
                        className="h-11 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-xs font-normal text-[#252a31] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                      />
                    </label>
                  )}
                  {canManageSuperAdmins && (
                    <label className="block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/65">
                      نقش کاربر
                      <select
                      value={formValues.role}
                      onChange={(event) => setFormValues((current) => ({ ...current, role: event.target.value as UserRole }))}
                      className="h-11 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-xs font-normal text-[#252a31] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#20242c] dark:text-white"
                    >
                      <option value="customer">مشتری</option>
                      <option value="admin">مدیر</option>
                      {canManageSuperAdmins && <option value="super_admin">مدیر ارشد</option>}
                      </select>
                    </label>
                  )}
                  {modalMode === 'edit' && (
                    <label className="block space-y-2 text-[10px] font-semibold text-[#68717d] dark:text-white/65">
                      وضعیت حساب
                      <select
                        value={formValues.isActive ? 'active' : 'inactive'}
                        onChange={(event) => setFormValues((current) => ({ ...current, isActive: event.target.value === 'active' }))}
                        className="h-11 w-full rounded-xl border border-[#e5e8ed] bg-white px-3 text-xs font-normal text-[#252a31] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#20242c] dark:text-white"
                      >
                        <option value="active">فعال</option>
                        <option value="inactive">غیرفعال</option>
                      </select>
                    </label>
                  )}
                </div>
                {formError && <p className="rounded-xl bg-rose-50 p-3 text-[10px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">{formError}</p>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-[#e9ebef] pt-4 dark:border-white/10">
                  <button type="button" onClick={() => setModalMode(selected ? 'view' : null)} disabled={formLoading} className="h-10 rounded-xl border border-[#e5e8ed] px-5 text-[10px] font-semibold text-[#68717d] dark:border-white/10 dark:text-white/65">انصراف</button>
                  <button type="submit" disabled={formLoading} className="h-10 rounded-xl bg-[#ff5a1f] px-6 text-[10px] font-semibold text-white disabled:opacity-50">{formLoading ? 'در حال ذخیره...' : modalMode === 'create' ? 'ایجاد کاربر' : 'ذخیره تغییرات'}</button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}