import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';
import { formatDashboardNumber } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

type DashboardCatalogStatusProps = {
  stats: DashboardStats;
};

function getPercentage(value: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

export default function DashboardCatalogStatus({ stats }: DashboardCatalogStatusProps) {
  const categoryInactive = Math.max(0, stats.categories.total - stats.categories.active);

  const items = [
    {
      label: 'محصولات فعال',
      value: stats.products.active,
      total: stats.products.total,
      color: 'bg-[#ff5a1f]',
    },
    {
      label: 'محصولات غیرفعال',
      value: stats.products.inactive,
      total: stats.products.total,
      color: 'bg-[#a7aaa5]',
    },
    {
      label: 'دسته‌بندی فعال',
      value: stats.categories.active,
      total: stats.categories.total,
      color: 'bg-[#4b9874]',
    },
    {
      label: 'دسته‌بندی غیرفعال',
      value: categoryInactive,
      total: stats.categories.total,
      color: 'bg-[#a7aaa5]',
    },
  ];

  return (
    <article className="border border-[#e2ded6] bg-[#faf9f6] p-5 dark:border-white/10 dark:bg-[#191d1f] sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-[#e8e4dc] pb-4 dark:border-white/10">
        <div>
          <p className="text-[9px] font-bold tracking-[0.16em] text-[#ff5a1f]">
            CATALOG HEALTH
          </p>
          <h2 className="mt-2 text-sm font-extrabold text-[#202326] dark:text-[#f3f0e9]">
            وضعیت کاتالوگ
          </h2>
          <p className="mt-1 text-[9px] leading-5 text-[#92938d] dark:text-white/35">
            نسبت موارد فعال به کل اطلاعات ثبت‌شده
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#e2ded6] text-[#777a78] dark:border-white/10 dark:text-white/55">
          <AppIcon name="layers" size={17} />
        </span>
      </div>

      <div className="mt-5 space-y-5">
        {items.map((item) => {
          const percentage = getPercentage(item.value, item.total);

          return (
            <div key={item.label}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-[10px] text-[#666a64] dark:text-white/60">
                  {item.label}
                </span>
                <span className="shrink-0 text-[10px] font-bold tabular-nums text-[#343834] dark:text-white/80">
                  {formatDashboardNumber(item.value)}
                  <span className="mr-1 text-[9px] font-normal text-[#a09d94] dark:text-white/35">
                    / {formatDashboardNumber(item.total)}
                  </span>
                </span>
              </div>
              <div
                className="h-1.5 overflow-hidden bg-[#e9e6df] dark:bg-white/10"
                role="progressbar"
                aria-label={item.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
              >
                <div
                  className={`h-full ${item.color}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Link
        href="/admin/groups"
        className="mt-6 inline-flex items-center gap-2 border-t border-[#e8e4dc] pt-4 text-[10px] font-bold text-[#e95120] hover:text-[#bd3c13] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff5a1f] dark:border-white/10 dark:text-[#ff8058]"
      >
        مدیریت دسته‌بندی‌ها
        <AppIcon name="arrow" size={13} />
      </Link>
    </article>
  );
}
