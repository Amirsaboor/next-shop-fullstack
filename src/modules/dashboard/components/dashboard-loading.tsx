export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-label="در حال بارگذاری داشبورد" aria-busy="true">
      <section>
        <div className="h-3 w-28 animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
        <div className="mt-3 h-7 w-48 animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
        <div className="mt-3 h-3 w-64 max-w-full animate-pulse rounded bg-[#e8eaee] dark:bg-white/10" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70"
          />
        ))}
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.55fr_1fr]">
        <div className="h-64 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.45fr_1fr]">
        <div className="h-80 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
        <div className="h-80 animate-pulse rounded-2xl border border-[#e8eaee] bg-white/70 dark:border-white/10 dark:bg-[#20242c]/70" />
      </section>
    </div>
  );
}
