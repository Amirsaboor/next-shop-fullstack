"use client";

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { useRequestClient } from '@/hooks/use-request-client';

type LoginUser = {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: string;
};

export default function Home() {
  const router = useRouter();
  const requestClient = useRequestClient();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await requestClient<LoginUser>({
        method: 'post',
        url: '/api/auth/login',
        data: { identifier, password },
        errorTitle: 'ورود به حساب کاربری',
      });

      if (response?.success) {
        router.push('/admin');
        router.refresh();
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'در ورود به حساب خطایی رخ داد',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f3f4f6] px-4 py-10 font-sans dark:bg-[#111318]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#ff5a1f]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-[#ff5a1f]/[0.07] blur-3xl"
      />

      <section className="relative w-full max-w-md rounded-3xl border border-white/80 bg-white/80 p-7 shadow-[0_24px_80px_rgba(18,20,23,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#1b1f27]/90 sm:p-9">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff5a1f] text-xl font-black text-white shadow-lg shadow-[#ff5a1f]/20">
            S
          </div>
          <p className="mt-5 text-xs font-semibold text-[#ff5a1f]">پنل مدیریت فروشگاه</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#20242a] dark:text-white">
            خوش آمدید
          </h1>
          <p className="mt-2 text-xs leading-6 text-[#858d98] dark:text-white/45">
            برای ورود به پنل مدیریت، اطلاعات حساب خود را وارد کنید.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="identifier"
              className="mb-2 block text-xs font-semibold text-[#424954] dark:text-white/75"
            >
              نام کاربری، ایمیل یا شماره موبایل <span className="mr-1 text-rose-500">*</span>
            </label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="اطلاعات ورود را وارد کنید"
              className="h-12 w-full rounded-xl border border-[#e5e7eb] bg-white px-4 text-sm text-[#252a31] outline-none transition placeholder:text-[#b0b6bf] focus:border-[#ff8b63] focus:ring-4 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/25"
              dir="auto"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-xs font-semibold text-[#424954] dark:text-white/75"
            >
              رمز عبور <span className="mr-1 text-rose-500">*</span>
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="رمز عبور خود را وارد کنید"
              className="h-12 w-full rounded-xl border border-[#e5e7eb] bg-white px-4 text-sm text-[#252a31] outline-none transition placeholder:text-[#b0b6bf] focus:border-[#ff8b63] focus:ring-4 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/25"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-6 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !identifier.trim() || !password}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] text-sm font-bold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:bg-[#ed4c14] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                در حال بررسی...
              </>
            ) : (
              'ورود به پنل مدیریت'
            )}
          </button>
        </form>

        <p className="mt-7 border-t border-[#eceef1] pt-5 text-center text-[10px] leading-6 text-[#a0a6af] dark:border-white/10 dark:text-white/35">
          دسترسی فقط برای حساب‌های دارای نقش مدیر مجاز است.
        </p>
      </section>
    </main>
  );
}
