import AppIcon from '@/components/ui/AppIcon';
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

export default function DashboardQuickLinks() {
  return (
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
  );
}
