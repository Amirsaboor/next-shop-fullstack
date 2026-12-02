'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type UserRole = 'customer' | 'admin' | 'super_admin';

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

  const resetFilters = () => {
    setSearch('');
    setRole('all');
    setStatus('all');
    setPage(1);
  };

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
        <div className="rounded-xl border border-[#e8eaee] bg-white/70 px-4 py-2.5 text-[11px] text-[#657080] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65">
          تعداد کل کاربران:
          <strong className="mr-2 text-[#ff5a1f]">{formatNumber(pagination.total)}</strong>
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
                    onClick={() => setSelected(user)}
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
                          setSelected(user);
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

      {selected && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/70 bg-[#f8f9fb] p-5 text-[#17191d] shadow-2xl dark:border-white/10 dark:bg-[#1c2028] dark:text-white sm:p-7"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e9ebef] pb-5 dark:border-white/10">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0e9] text-lg font-bold text-[#ff5a1f]">
                  {selected.firstName.slice(0, 1)}
                </span>
                <div>
                  <p className="text-[10px] text-[#9299a3]">پروفایل کاربر</p>
                  <h2 id="user-modal-title" className="mt-1 text-lg font-extrabold">
                    {selected.firstName} {selected.lastName}
                  </h2>
                  <p className="mt-1 text-[10px] text-[#9299a3]">@{selected.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="بستن"
                className="rounded-xl border border-[#e5e8ed] px-3 py-2 text-lg text-[#7d8591] hover:text-[#ff5a1f] dark:border-white/10"
              >
                ×
              </button>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ['شماره موبایل', selected.mobile],
                ['ایمیل', selected.email],
                ['نام کاربری', selected.username],
                ['تاریخ عضویت', formatDate(selected.createdAt)],
                ['نقش کاربری', roleLabels[selected.role]],
                ['وضعیت حساب', selected.isActive ? 'فعال' : 'غیرفعال'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-white p-4 dark:bg-white/[0.045]">
                  <p className="text-[9px] text-[#9299a3]">{label}</p>
                  <p className="mt-2 break-words text-xs font-bold">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[10px] leading-6 text-[#9299a3]">
              برای مشاهده آدرس‌ها، سبد خرید و سوابق سفارش، اتصال جزئیات کامل کاربر در مرحله بعد انجام می‌شود.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-10 rounded-xl bg-[#252a31] px-5 text-[11px] font-semibold text-white dark:bg-white/10"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
