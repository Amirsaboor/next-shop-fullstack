import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';
import { formatDashboardNumber } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

type DashboardCatalogStatusProps = {
  stats: DashboardStats;
};

export default function DashboardCatalogStatus({ stats }: DashboardCatalogStatusProps) {
  const items = [
    { label: 'محصولات فعال', value: stats.products.active },
    { label: 'محصولات غیرفعال', value: stats.products.inactive },
    { label: 'دسته‌بندی‌های فعال', value: stats.categories.active },
  ];

  return (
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
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between">
              <span className="text-[10px] text-[#9299a3] dark:text-white/45">
                {item.label}
              </span>
              <span className="text-xs font-bold text-[#343941] dark:text-white">
                {formatDashboardNumber(item.value)}
              </span>
            </div>
          ))}
        </div>
        <Link
          href="/admin/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#fff0e9] px-3 py-2.5 text-[10px] font-bold text-[#f0521b] transition hover:bg-[#ffe3d8]"
        >
          مدیریت محصولات <AppIcon name="arrow" size={14} />
        </Link>
      </div>
    </article>
  );
}
