import AppIcon from '@/components/ui/AppIcon';
import { formatDashboardNumber } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

type DashboardStatCardsProps = {
  stats: DashboardStats;
};

export default function DashboardStatCards({ stats }: DashboardStatCardsProps) {
  const cards = [
    {
      title: 'کل محصولات',
      value: stats.products.total,
      note: `${formatDashboardNumber(stats.products.active)} فعال از ${formatDashboardNumber(stats.products.total)} محصول`,
      icon: 'box',
    },
    {
      title: 'دسته‌بندی‌ها',
      value: stats.categories.total,
      note: `${formatDashboardNumber(stats.categories.active)} دسته‌بندی فعال`,
      icon: 'layers',
    },
    {
      title: 'کل سفارش‌ها',
      value: stats.orders.total,
      note: `${formatDashboardNumber(stats.orders.pendingPayment)} در انتظار پرداخت`,
      icon: 'receipt',
    },
    {
      title: 'کاربران ثبت‌شده',
      value: stats.users.total,
      note: 'حساب‌های فعال در فهرست کاربران',
      icon: 'users',
    },
  ];

  return (
    <section aria-label="آمار کلی فروشگاه" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map((card, index) => (
        <article
          key={card.title}
          className={`relative min-w-0 border border-[#e2ded6] bg-[#faf9f6] p-4 transition-colors hover:border-[#c9c2b7] dark:border-white/10 dark:bg-[#191d1f] dark:hover:border-white/20 sm:p-5 ${index === 0 ? 'border-t-[3px] border-t-[#ff5a1f]' : 'border-t-[3px] border-t-transparent'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold text-[#777a78] dark:text-white/50 sm:text-[11px]">
              {card.title}
            </p>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center ${index === 0 ? 'bg-[#ffede5] text-[#ef5728] dark:bg-[#ff5a1f]/10 dark:text-[#ff8058]' : 'bg-[#eeece6] text-[#777a78] dark:bg-white/[0.06] dark:text-white/55'}`}>
              <AppIcon name={card.icon} size={17} />
            </span>
          </div>

          <p className="mt-4 text-[25px] font-black leading-none tracking-tight text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">
            {formatDashboardNumber(card.value)}
          </p>

          <p className="mt-3 min-h-4 text-[9px] leading-5 text-[#898b86] dark:text-white/40">
            {card.note}
          </p>
        </article>
      ))}
    </section>
  );
}
