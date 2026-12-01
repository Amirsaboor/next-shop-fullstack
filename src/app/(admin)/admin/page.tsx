import { Suspense } from 'react';
import AppIcon from '@/components/ui/AppIcon';
import { serverRequest } from '@/lib/api/server-request';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';
import Link from 'next/link';

const quickLinks = [
  {
    title: 'مدیریت محصولات',
    description: 'افزودن و ویرایش کالاها و موجودی',
    icon: 'box',
    href: '/admin/products',
  },
  {
    title: 'دسته‌بندی‌ها',
    description: 'ساخت گروه‌ها و زیرگروه‌ها',
    icon: 'layers',
    href: '/admin/categories',
  },
  {
    title: 'سفارش‌ها',
    description: 'بررسی و پیگیری سفارش مشتریان',
    icon: 'receipt',
    href: '/admin/orders',
  },
];

const numberFormatter = new Intl.NumberFormat('fa-IR');

const orderStatusLabels: Record<DashboardStats['recentOrders'][number]['status'], string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  processing: 'در حال پردازش',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'مرجوع‌شده',
};

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

function formatPrice(value: number) {
  return `${formatNumber(value)} تومان`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#e5e8ed] bg-white/45 px-5 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.035]">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#a1a7b0] shadow-sm dark:bg-white/[0.06] dark:text-white/40">
        <AppIcon name="activity" size={23} />
      </span>
      <p className="mt-4 text-xs font-semibold text-[#515966] dark:text-white/75">{title}</p>
      <p className="mt-2 max-w-sm text-[10px] leading-6 text-[#969da7] dark:text-white/40">
        {description}
      </p>
    </div>
  );
}

async function AdminDashboardContent() {
  const response = await serverRequest<DashboardStats>({
    url: '/api/admin/dashboard',
    forwardCookieNames: ['shop_session'],
    errorTitle: 'دریافت اطلاعات داشبورد',
  });

  const statsData = response.data;

  if (!statsData) {
    throw new Error('اطلاعات داشبورد از سرور دریافت نشد');
  }

  const stats = [
    {
      title: 'کل محصولات',
      value: formatNumber(statsData.products.total),
      note: `${formatNumber(statsData.products.active)} فعال · ${formatNumber(statsData.products.inactive)} غیرفعال`,
      icon: 'box',
    },
    {
      title: 'دسته‌بندی‌ها',
      value: formatNumber(statsData.categories.total),
      note: `${formatNumber(statsData.categories.active)} دسته‌بندی فعال`,
      icon: 'layers',
    },
    {
      title: 'کل سفارش‌ها',
      value: formatNumber(statsData.orders.total),
      note: `${formatNumber(statsData.orders.pendingPayment)} در انتظار پرداخت`,
      icon: 'receipt',
    },
    {
      title: 'کل کاربران',
      value: formatNumber(statsData.users.total),
      note: 'مجموع حساب‌های ثبت‌شده',
      icon: 'users',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#ff5a1f]">خوش آمدید، مدیر عزیز</p>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#17191d] dark:text-white sm:text-2xl">
            داشبورد فروشگاه
          </h1>
          <p className="mt-2 text-xs leading-6 text-[#8d949e] dark:text-white/45">
            نمای کلی وضعیت فروشگاه و دسترسی سریع به بخش‌های مدیریتی
          </p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-xl border border-[#e8eaee] bg-white px-3 py-2 text-[10px] text-[#7c8490] dark:border-white/10 dark:bg-[#191d24] dark:text-white/50">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> وضعیت پنل: فعال
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {stats.map((stat, index) => (
          <article
            key={stat.title}
            className="group relative isolate overflow-hidden rounded-2xl border border-white/85 bg-white/70 p-5 shadow-[0_8px_30px_rgba(18,20,23,0.05)] backdrop-blur-2xl transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(18,20,23,0.075)] dark:border-white/10 dark:bg-[#20242c]/70"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-[#ff5a1f]/[0.10] blur-[38px] transition group-hover:scale-125 dark:bg-[#ff5a1f]/[0.16]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 right-1/3 h-28 w-28 rounded-full bg-[#7588ff]/[0.07] blur-[42px] dark:bg-[#7588ff]/[0.12]"
            />
            <div className="relative z-10 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-[#7f8792] dark:text-white/50">
                  {stat.title}
                </p>
                <p className="mt-3 text-[27px] font-extrabold tracking-tight text-[#20242a] dark:text-white">
                  {stat.value}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  index === 0
                    ? 'bg-[#fff0e9] text-[#ff5a1f]'
                    : 'bg-[#f2f4f7] text-[#67717e] dark:bg-white/[0.07] dark:text-white/65'
                }`}
              >
                <AppIcon name={stat.icon} size={21} />
              </span>
            </div>
            <p className="relative z-10 mt-3 border-t border-[#f0f1f3] pt-3 text-[10px] text-[#a0a6af] dark:border-white/[0.07] dark:text-white/35">
              {stat.note}
            </p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.55fr_1fr]">
        <article className="relative isolate overflow-hidden rounded-2xl border border-white/85 bg-white/70 p-5 shadow-[0_8px_30px_rgba(18,20,23,0.05)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#20242c]/70 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#252a31] dark:text-white">وضعیت فروش</h2>
              <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
                مجموع پرداخت‌های موفق ثبت‌شده
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0e9] text-[#ff5a1f]">
              <AppIcon name="trending-up" size={20} />
            </span>
          </div>
          <p className="mt-7 text-2xl font-extrabold tracking-tight text-[#20242a] dark:text-white sm:text-3xl">
            {formatPrice(statsData.revenue.paid)}
          </p>
          <p className="mt-2 text-[10px] text-[#9299a3] dark:text-white/40">
            مجموع مبلغ سفارش‌هایی که پرداخت آن‌ها با موفقیت ثبت شده است
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#f0f1f3] pt-4 dark:border-white/[0.07]">
            <div>
              <p className="text-[10px] text-[#9299a3] dark:text-white/40">سفارش‌های کل</p>
              <p className="mt-1 text-sm font-bold text-[#343941] dark:text-white">
                {formatNumber(statsData.orders.total)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#9299a3] dark:text-white/40">در انتظار پرداخت</p>
              <p className="mt-1 text-sm font-bold text-[#f0521b]">
                {formatNumber(statsData.orders.pendingPayment)}
              </p>
            </div>
          </div>
        </article>

        <article className="relative isolate overflow-hidden rounded-2xl border border-white/85 bg-white/70 p-5 shadow-[0_8px_30px_rgba(18,20,23,0.05)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#20242c]/70 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#252a31] dark:text-white">دسترسی سریع</h2>
              <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
                رفتن به بخش‌های اصلی مدیریت
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4f5f7] text-[#6e7783] dark:bg-white/[0.06] dark:text-white/60">
              <AppIcon name="activity" />
            </span>
          </div>
          <div className="relative z-10 mt-5 space-y-2.5">
            {quickLinks.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="flex items-center gap-3 rounded-xl border border-[#eef0f3] p-3 transition hover:border-[#ffd2c2] hover:bg-[#fffaf8] dark:border-white/[0.07] dark:hover:bg-white/[0.035]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff0e9] text-[#ff5a1f]">
                  <AppIcon name={item.icon} size={19} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-[#3b414a] dark:text-white/85">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-[9px] text-[#9aa1aa] dark:text-white/35">
                    {item.description}
                  </span>
                </span>
                <AppIcon name="arrow" size={15} />
              </Link>
            ))}
          </div>
        </article>
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.45fr_1fr]">
        <article className="relative isolate overflow-hidden rounded-2xl border border-white/85 bg-white/70 p-5 shadow-[0_8px_30px_rgba(18,20,23,0.05)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#20242c]/70 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#252a31] dark:text-white">آخرین سفارش‌ها</h2>
              <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
                پنج سفارش ثبت‌شده اخیر
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="text-[10px] font-semibold text-[#ff5a1f] transition hover:text-[#d9430e]"
            >
              مشاهده همه
            </Link>
          </div>

          {statsData.recentOrders.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="هنوز سفارشی ثبت نشده است"
                description="پس از ثبت اولین سفارش، اطلاعات آن در این قسمت نمایش داده می‌شود."
              />
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-right">
                <thead>
                  <tr className="border-b border-[#eef0f3] text-[10px] text-[#9299a3] dark:border-white/[0.07] dark:text-white/40">
                    <th className="px-3 py-3 font-medium">شماره سفارش</th>
                    <th className="px-3 py-3 font-medium">مشتری</th>
                    <th className="px-3 py-3 font-medium">مبلغ</th>
                    <th className="px-3 py-3 font-medium">وضعیت</th>
                    <th className="px-3 py-3 font-medium">تاریخ</th>
                  </tr>
                </thead>
                <tbody>
                  {statsData.recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      className="border-b border-[#f1f2f4] text-[10px] last:border-0 dark:border-white/[0.05]"
                    >
                      <td className="whitespace-nowrap px-3 py-4 font-semibold text-[#343941] dark:text-white/85">
                        {order.orderNumber}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#68717d] dark:text-white/60">
                        {order.user
                          ? `${order.user.firstName ?? ''} ${order.user.lastName ?? ''}`.trim() || '—'
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#343941] dark:text-white/75">
                        {formatPrice(order.total)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4">
                        <span className="rounded-lg bg-[#f3f4f6] px-2 py-1 text-[9px] text-[#68717d] dark:bg-white/[0.07] dark:text-white/65">
                          {orderStatusLabels[order.status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#9299a3] dark:text-white/40">
                        {formatDate(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-[#e8eaee] bg-white/75 p-6 text-[#252a31] shadow-[0_8px_28px_rgba(18,20,23,0.07)] dark:border-white/10 dark:bg-[#20242c] dark:text-white">
          <div className="absolute -left-12 -top-12 h-44 w-44 rounded-full border-[24px] border-[#ff5a1f]/10" />
          <div className="absolute -left-4 top-16 h-24 w-24 rounded-full bg-[#ff5a1f]/10 blur-2xl" />
          <div className="relative">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff5a1f] text-white">
              <AppIcon name="box" size={22} />
            </span>
            <p className="mt-5 text-base font-bold">وضعیت کاتالوگ فروشگاه</p>
            <p className="mt-2 text-[11px] leading-7 text-[#7f8792] dark:text-white/50">
              خلاصه وضعیت محصولات و دسته‌بندی‌های ثبت‌شده در فروشگاه
            </p>
            <div className="mt-6 space-y-4 border-t border-[#eef0f3] pt-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#9299a3] dark:text-white/45">محصولات فعال</span>
                <span className="text-xs font-bold text-[#343941] dark:text-white">
                  {formatNumber(statsData.products.active)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#9299a3] dark:text-white/45">محصولات غیرفعال</span>
                <span className="text-xs font-bold text-[#343941] dark:text-white">
                  {formatNumber(statsData.products.inactive)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#9299a3] dark:text-white/45">دسته‌بندی‌های فعال</span>
                <span className="text-xs font-bold text-[#343941] dark:text-white">
                  {formatNumber(statsData.categories.active)}
                </span>
              </div>
            </div>
            <Link
              href="/admin/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#fff0e9] px-3 py-2.5 text-[10px] font-bold text-[#f0521b] transition hover:bg-[#ffe3d8]"
            >
              مدیریت محصولات <AppIcon name="arrow" size={14} />
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}


function DashboardLoading() {
  return (
    <div className="space-y-6" aria-label="در حال بارگذاری داشبورد" aria-busy="true">
      <section>
        <div className="h-3 w-28 animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
        <div className="mt-3 h-7 w-48 animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
        <div className="mt-3 h-3 w-64 max-w-full animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70"
          />
        ))}
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.55fr_1fr]">
        <div className="h-64 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.45fr_1fr]">
        <div className="h-80 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
        <div className="h-80 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
