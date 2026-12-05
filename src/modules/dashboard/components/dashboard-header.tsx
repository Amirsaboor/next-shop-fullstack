import AppIcon from '@/components/ui/AppIcon';

export default function DashboardHeader() {
  return (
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
  );
}
