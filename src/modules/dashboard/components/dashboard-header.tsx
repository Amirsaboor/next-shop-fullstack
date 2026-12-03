import AppIcon from '@/components/ui/AppIcon';

export default function DashboardHeader() {
  return (
    <header className="flex flex-col justify-between gap-5 border-b border-[#dedbd4] pb-6 dark:border-white/10 sm:flex-row sm:items-end">
      <div>
        <p className="text-[10px] font-bold tracking-[0.2em] text-[#ff5a1f]">
          SABOOR SHOP <span className="px-1 text-[#a6a39c]">/</span> مدیریت
        </p>
        <h1 className="mt-3 text-[26px] font-black tracking-tight text-[#17191d] dark:text-[#f3f0e9] sm:text-[32px]">
          نمای کلی فروشگاه
        </h1>
        <p className="mt-2 text-xs leading-6 text-[#777a78] dark:text-white/45">
          تصویری روشن از محصولات، سفارش‌ها و عملکرد مالی فروشگاه
        </p>
      </div>

      <div className="flex w-fit items-center gap-3 border-r-2 border-[#ff5a1f] bg-[#ebe8e1] px-4 py-3 dark:bg-white/[0.045]">
        <AppIcon name="grid" size={18} className="text-[#777a78] dark:text-white/55" />
        <div>
          <p className="text-[10px] font-bold text-[#333633] dark:text-white/80">
            فضای مدیریت
          </p>
          <p className="mt-1 text-[9px] text-[#858780] dark:text-white/40">
            گزارش کلی کسب‌وکار
          </p>
        </div>
      </div>
    </header>
  );
}
