import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';

const quickLinks = [
  {
    title: 'مدیریت محصولات',
    description: 'فهرست و ویرایش کالاها',
    icon: 'box',
    href: '/admin/products',
  },
  {
    title: 'گروه‌های محصولات',
    description: 'مدیریت دسته‌های اصلی',
    icon: 'grid',
    href: '/admin/groups',
  },
  {
    title: 'زیرگروه‌ها',
    description: 'مدیریت سطوح دسته‌بندی',
    icon: 'layers',
    href: '/admin/subgroups',
  },
  {
    title: 'سفارش‌ها',
    description: 'بررسی و پیگیری خریدها',
    icon: 'receipt',
    href: '/admin/orders',
  },
  {
    title: 'کاربران',
    description: 'مدیریت حساب مشتریان',
    icon: 'users',
    href: '/admin/users',
  },
];

export default function DashboardQuickLinks() {
  return (
    <article className="border border-[#e2ded6] bg-[#faf9f6] p-5 dark:border-white/10 dark:bg-[#191d1f] sm:p-6">
      <div className="flex items-end justify-between gap-3 border-b border-[#e8e4dc] pb-4 dark:border-white/10">
        <div>
          <p className="text-[9px] font-bold tracking-[0.16em] text-[#ff5a1f]">
            SHORTCUTS
          </p>
          <h2 className="mt-2 text-sm font-extrabold text-[#202326] dark:text-[#f3f0e9]">
            دسترسی سریع
          </h2>
        </div>
        <span className="text-[9px] text-[#92938d] dark:text-white/35">
          مسیرهای مدیریت
        </span>
      </div>

      <nav aria-label="دسترسی سریع داشبورد" className="mt-1">
        {quickLinks.map((item, index) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center gap-3 border-b border-[#eeebe5] py-3 last:border-0 hover:bg-[#f3f0e9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f] dark:border-white/[0.07] dark:hover:bg-white/[0.035]"
          >
            <span className="w-5 shrink-0 text-[9px] font-semibold tabular-nums text-[#a2a097] dark:text-white/30">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#eeece6] text-[#666a66] transition-colors group-hover:bg-[#ffede5] group-hover:text-[#ef5728] dark:bg-white/[0.06] dark:text-white/55 dark:group-hover:bg-[#ff5a1f]/10 dark:group-hover:text-[#ff8058]">
              <AppIcon name={item.icon} size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold text-[#343834] dark:text-white/85">
                {item.title}
              </span>
              <span className="mt-1 block text-[9px] text-[#92938d] dark:text-white/35">
                {item.description}
              </span>
            </span>
            <AppIcon name="arrow" size={14} className="shrink-0 text-[#aaa79f] transition-transform group-hover:-translate-x-1 group-hover:text-[#ff5a1f] dark:text-white/30" />
          </Link>
        ))}
      </nav>
    </article>
  );
}
