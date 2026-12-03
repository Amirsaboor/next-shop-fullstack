export default function DashboardLoading() {
  return (
    <div className="space-y-7 sm:space-y-8" aria-label="در حال بارگذاری داشبورد" aria-busy="true">
      <section className="border-b border-[#dedbd4] pb-6 dark:border-white/10">
        <div className="h-3 w-36 animate-pulse bg-[#e3e0d9] dark:bg-white/10" />
        <div className="mt-4 h-8 w-56 max-w-full animate-pulse bg-[#e3e0d9] dark:bg-white/10" />
        <div className="mt-3 h-3 w-72 max-w-full animate-pulse bg-[#e3e0d9] dark:bg-white/10" />
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse border border-[#e2ded6] border-t-[3px] border-t-[#e3e0d9] bg-[#faf9f6] dark:border-white/10 dark:bg-[#191d1f]"
          />
        ))}
      </section>

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.8fr)]">
        <div className="h-[270px] animate-pulse bg-[#252a2d] dark:bg-[#252a2d]" />
        <div className="h-[270px] animate-pulse border border-[#e2ded6] bg-[#faf9f6] dark:border-white/10 dark:bg-[#191d1f]" />
      </section>

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <div className="h-[340px] animate-pulse border border-[#e2ded6] bg-[#faf9f6] dark:border-white/10 dark:bg-[#191d1f]" />
        <div className="h-[340px] animate-pulse border border-[#e2ded6] bg-[#faf9f6] dark:border-white/10 dark:bg-[#191d1f]" />
      </section>
    </div>
  );
}
