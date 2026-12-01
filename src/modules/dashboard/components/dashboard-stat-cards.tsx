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
      value: formatDashboardNumber(stats.products.total),
      note: `${formatDashboardNumber(stats.products.active)} فعال · ${formatDashboardNumber(stats.products.inactive)} غیرفعال`,
      icon: 'box',
    },
    {
      title: 'دسته‌بندی‌ها',
      value: formatDashboardNumber(stats.categories.total),
      note: `${formatDashboardNumber(stats.categories.active)} دسته‌بندی فعال`,
      icon: 'layers',
    },
    {
      title: 'کل سفارش‌ها',
      value: formatDashboardNumber(stats.orders.total),
      note: `${formatDashboardNumber(stats.orders.pendingPayment)} در انتظار پرداخت`,
      icon: 'receipt',
    },
    {
      title: 'کل کاربران',
      value: formatDashboardNumber(stats.users.total),
      note: 'مجموع حساب‌های ثبت‌شده',
      icon: 'users',
    },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {cards.map((card, index) => (
        <article
          key={card.title}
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
                {card.title}
              </p>
              <p className="mt-3 text-[27px] font-extrabold tracking-tight text-[#20242a] dark:text-white">
                {card.value}
              </p>
            </div>
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                index === 0
                  ? 'bg-[#fff0e9] text-[#ff5a1f]'
                  : 'bg-[#f2f4f7] text-[#67717e] dark:bg-white/[0.07] dark:text-white/65'
              }`}
            >
              <AppIcon name={card.icon} size={21} />
            </span>
          </div>
          <p className="relative z-10 mt-3 border-t border-[#f0f1f3] pt-3 text-[10px] text-[#a0a6af] dark:border-white/[0.07] dark:text-white/35">
            {card.note}
          </p>
        </article>
      ))}
    </section>
  );
}
