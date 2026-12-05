import Link from 'next/link';

export default function HomePage() {
  return (
    <main dir="rtl" className="flex min-h-screen flex-col items-center justify-center bg-[#f7f6f2] px-6 text-center text-[#202326] dark:bg-[#111416] dark:text-white">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ff5a1f] text-2xl font-black text-white">S</span>
      <p className="mt-7 text-xs font-bold text-[#ff5a1f]">Saboor Shop</p>
      <h1 className="mt-3 text-3xl font-black">فروشگاه در حال آماده‌سازی است</h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-[#85877f] dark:text-white/50">به‌زودی می‌توانید محصولات فروشگاه را از این صفحه مشاهده و خریداری کنید.</p>
      <Link href="/login" className="mt-8 inline-flex h-11 items-center justify-center rounded-xl border border-[#dedbd3] px-5 text-xs font-bold transition hover:border-[#ff5a1f] hover:text-[#ff5a1f] dark:border-white/15">ورود مدیران</Link>
    </main>
  );
}
