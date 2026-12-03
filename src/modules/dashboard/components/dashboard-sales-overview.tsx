import AppIcon from '@/components/ui/AppIcon';
import { formatDashboardNumber, formatDashboardPrice } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

type DashboardSalesOverviewProps = {
  stats: DashboardStats;
};

export default function DashboardSalesOverview({ stats }: DashboardSalesOverviewProps) {
  return (
    <article className="relative flex min-h-[260px] flex-col justify-between overflow-hidden bg-[#171b1e] p-5 text-white sm:p-7">
      <span aria-hidden="true" className="absolute inset-y-0 right-0 w-[3px] bg-[#ff5a1f]" />

      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold tracking-[0.16em] text-[#ff9a76]">
            PERFORMANCE <span className="px-1 text-white/25">/</span> فروش
          </p>
          <h2 className="mt-3 text-sm font-bold text-white sm:text-base">
            درآمد پرداخت‌شده
          </h2>
          <p className="mt-1 text-[10px] leading-5 text-white/45">
            مجموع پرداخت‌های موفق ثبت‌شده در سفارش‌ها
          </p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/10 text-[#ff8a61]">
          <AppIcon name="trending-up" size={20} />
        </span>
      </div>

      <div className="relative mt-8">
        <p className="break-words text-[27px] font-black leading-tight tracking-tight text-white sm:text-[34px]">
          {formatDashboardPrice(stats.revenue.paid)}
        </p>
        <p className="mt-2 text-[9px] text-white/35">
          واحد پول: تومان
        </p>
      </div>

      <div className="relative mt-7 grid grid-cols-2 border-t border-white/10 pt-4">
        <div className="border-l border-white/10 pl-4">
          <p className="text-[10px] text-white/45">کل سفارش‌ها</p>
          <p className="mt-2 text-lg font-bold text-white">
            {formatDashboardNumber(stats.orders.total)}
          </p>
        </div>
        <div className="pr-4">
          <p className="text-[10px] text-white/45">در انتظار پرداخت</p>
          <p className="mt-2 flex items-center gap-2 text-lg font-bold text-[#ff9a76]">
            <AppIcon name="clock" size={15} />
            {formatDashboardNumber(stats.orders.pendingPayment)}
          </p>
        </div>
      </div>
    </article>
  );
}
