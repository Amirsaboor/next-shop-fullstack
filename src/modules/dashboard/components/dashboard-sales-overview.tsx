import AppIcon from '@/components/ui/AppIcon';
import { formatDashboardNumber, formatDashboardPrice } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

type DashboardSalesOverviewProps = {
  stats: DashboardStats;
};

export default function DashboardSalesOverview({ stats }: DashboardSalesOverviewProps) {
  return (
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
        {formatDashboardPrice(stats.revenue.paid)}
      </p>
      <p className="mt-2 text-[10px] text-[#9299a3] dark:text-white/40">
        مجموع مبلغ سفارش‌هایی که پرداخت آن‌ها با موفقیت ثبت شده است
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#f0f1f3] pt-4 dark:border-white/[0.07]">
        <div>
          <p className="text-[10px] text-[#9299a3] dark:text-white/40">سفارش‌های کل</p>
          <p className="mt-1 text-sm font-bold text-[#343941] dark:text-white">
            {formatDashboardNumber(stats.orders.total)}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-[#9299a3] dark:text-white/40">در انتظار پرداخت</p>
          <p className="mt-1 text-sm font-bold text-[#f0521b]">
            {formatDashboardNumber(stats.orders.pendingPayment)}
          </p>
        </div>
      </div>
    </article>
  );
}
