'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

type MenuChild = { label: string; href: string; icon: string };
type MenuItem = { label: string; icon: string } & (
  | { href: string; soon?: boolean; children?: never }
  | { children: MenuChild[]; href?: never; soon?: never }
);

function getPageTitle(pathname: string) {
  if (pathname.startsWith('/admin/products')) return 'محصولات';
  if (pathname.startsWith('/admin/brands')) return 'مدیریت برندها';
  if (pathname.startsWith('/admin/attributes')) return 'ویژگی‌های محصولات';
  if (pathname.startsWith('/admin/product-filters')) return 'فیلتر پیشرفته محصولات';
  if (pathname.startsWith('/admin/groups')) return 'گروه‌ها';
  if (pathname.startsWith('/admin/subgroups')) return 'زیرگروه‌ها';
  if (pathname.startsWith('/admin/orders')) return 'سفارش‌ها';
  if (pathname.startsWith('/admin/warehouses')) return 'مدیریت انبارها';
  if (pathname.startsWith('/admin/payment-methods')) return 'روش‌های پرداخت';
  if (pathname.startsWith('/admin/shipping-methods')) return 'روش‌های ارسال';
  if (pathname.startsWith('/admin/finance')) return 'مدیریت مالی';
  if (pathname.startsWith('/admin/payments')) return 'بررسی پرداخت‌ها';
  if (pathname.startsWith('/admin/users')) return 'کاربران';
  if (pathname.startsWith('/admin/pages')) return 'مدیریت صفحات ثابت';
  if (pathname.startsWith('/admin/menus')) return 'مدیریت منوها';
  return 'داشبورد';
}

const menuItems: MenuItem[] = [
  { label: 'داشبورد', href: '/admin', icon: 'dashboard' },
  {
    label: 'مدیریت محصولات',
    icon: 'box',
    children: [
      { label: 'گروه‌ها', href: '/admin/groups', icon: 'layers' },
      { label: 'زیرگروه‌ها', href: '/admin/subgroups', icon: 'layers' },
      { label: 'محصولات', href: '/admin/products', icon: 'box' },
      { label: 'برندها', href: '/admin/brands', icon: 'box' },
      { label: 'ویژگی‌ها', href: '/admin/attributes', icon: 'settings' },
      { label: 'فیلتر محصولات', href: '/admin/product-filters', icon: 'filter' },
    ],
  },
  {
    label: 'مالی و حسابداری',
    icon: 'activity',
    children: [
      { label: 'مدیریت مالی', href: '/admin/finance', icon: 'activity' },
      { label: 'بررسی پرداخت‌ها', href: '/admin/payments', icon: 'layers' },
      { label: 'روش‌های پرداخت', href: '/admin/payment-methods', icon: 'layers' },
    ],
  },
  { label: 'سفارش‌ها', href: '/admin/orders', icon: 'receipt' },
  { label: 'انبارها', href: '/admin/warehouses', icon: 'box' },
  { label: 'روش‌های ارسال', href: '/admin/shipping-methods', icon: 'truck' },
  { label: 'کاربران', href: '/admin/users', icon: 'users' },
  { label: 'مدیریت صفحات', href: '/admin/pages', icon: 'file' },
  { label: 'مدیریت منوها', href: '/admin/menus', icon: 'menu' },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const showToast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [productsMenuOpen, setProductsMenuOpen] = useState(false);
  const [financeMenuOpen, setFinanceMenuOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('admin-theme');
    if (savedTheme === 'dark') setDark(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    window.localStorage.setItem('admin-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    setMobileOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
    if (
      pathname.startsWith('/admin/products') ||
      pathname.startsWith('/admin/groups') ||
      pathname.startsWith('/admin/subgroups') ||
      pathname.startsWith('/admin/brands') ||
      pathname.startsWith('/admin/attributes') ||
      pathname.startsWith('/admin/product-filters')
    ) {
      setProductsMenuOpen(true);
    }
    if (pathname.startsWith('/admin/finance') || pathname.startsWith('/admin/payments') || pathname.startsWith('/admin/payment-methods')) {
      setFinanceMenuOpen(true);
    }
  }, [pathname]);

  async function logout() {
    setLogoutLoading(true);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('خروج از حساب انجام نشد؛ دوباره تلاش کنید.');
      router.replace('/login');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خروج از حساب ناموفق بود.';
      showToast('error', 'خروج از حساب ناموفق بود', message);
    } finally {
      setLogoutLoading(false);
    }
  }

  const sidebarWidth = collapsed ? 'lg:mr-[88px]' : 'lg:mr-[264px]';

  return (
    <div className={`admin-theme relative isolate min-h-screen overflow-hidden bg-[#f3f1ec] text-[#202326] transition-colors dark:bg-[#111416] dark:text-[#f1eee8] ${dark ? "dark" : ""}`}>
      {mobileOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-50 flex flex-col overflow-hidden border-l transition-all duration-300 ${dark ? 'border-white/[0.08] bg-[#191d1f] text-[#f1eee8] shadow-2xl shadow-black/30' : 'border-[#e5e0d7] bg-[#faf9f6] text-[#292c2e] shadow-xl shadow-[#5b5144]/[0.08]'} ${mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'} ${collapsed ? 'w-[264px] lg:w-[88px]' : 'w-[264px]'}`}
      >
        <div
          className={`relative z-10 flex h-[82px] shrink-0 items-center border-b ${dark ? 'border-white/[0.08]' : 'border-[#e8e3da]'} ${collapsed && !mobileOpen ? 'justify-center px-3' : 'justify-between px-5'}`}
        >
          <Link href="/admin" className="flex min-w-0 items-center gap-3" title="Saboor Shop">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#ff5a1f] text-xl font-black shadow-lg shadow-[#ff5a1f]/20">
              S
            </span>
            {(!collapsed || mobileOpen) && (
              <span className="min-w-0">
                <span className="block text-[15px] font-bold tracking-tight">Saboor Shop</span>
                <span
                  className={`mt-1 block text-[10px] ${dark ? 'text-white/45' : 'text-[#77819a]'}`}
                >
                  مدیریت فروشگاه
                </span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-2 text-white/55 hover:bg-white/10 lg:hidden"
            aria-label="بستن منو"
          >
            <AppIcon name="close" />
          </button>
        </div>

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-7 [scrollbar-width:thin] [scrollbar-color:rgba(128,128,128,0.35)_transparent]">
          {(!collapsed || mobileOpen) && (
            <p
              className={`mb-3 px-3 text-[10px] font-semibold tracking-widest ${dark ? 'text-white/35' : 'text-[#8b94aa]'}`}
            >
              منوی اصلی
            </p>
          )}
          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              if (item.children) {
                const sectionActive = item.children.some(
                  (child) => pathname === child.href || pathname.startsWith(child.href + '/'),
                );
                const isFinanceGroup = item.label === 'مالی و حسابداری';
                const groupOpen = isFinanceGroup ? financeMenuOpen : productsMenuOpen;
                const expanded = groupOpen && (!collapsed || mobileOpen);
                return (
                  <div key={item.label}>
                    <button
                      type="button"
                      onClick={() => {
                        if (collapsed && !mobileOpen) {
                          setCollapsed(false);
                          if (isFinanceGroup) setFinanceMenuOpen(true);
                          else setProductsMenuOpen(true);
                        } else if (isFinanceGroup) {
                          setFinanceMenuOpen((value) => !value);
                        } else {
                          setProductsMenuOpen((value) => !value);
                        }
                      }}
                      aria-expanded={expanded}
                      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[13px] transition-all ${collapsed && !mobileOpen ? 'justify-center' : ''} ${sectionActive ? (dark ? 'font-semibold text-white' : 'font-semibold text-[#303a55]') : dark ? 'text-white/65 hover:bg-white/[0.06] hover:text-white' : 'text-[#65708a] hover:bg-white/[0.65] hover:text-[#303a55]'}`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition ${sectionActive ? 'bg-[#ff5a1f] text-white shadow-lg shadow-[#ff5a1f]/25' : dark ? 'text-white/60 group-hover:text-white' : 'text-[#8490aa] group-hover:text-[#ff5a1f]'}`}
                      >
                        <AppIcon name={item.icon} size={20} />
                      </span>
                      {(!collapsed || mobileOpen) && (
                        <>
                          <span className="flex-1 text-right">{item.label}</span>
                          <span
                            className={`transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
                          >
                            <AppIcon name="chevron" size={15} />
                          </span>
                        </>
                      )}
                    </button>
                    {expanded && (
                      <div className="relative mr-[29px] mt-1 space-y-1 border-r border-[#dce2f0] pr-3 dark:border-white/10">
                        {item.children.map((child) => {
                          const active =
                            pathname === child.href || pathname.startsWith(child.href + '/');
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              title={collapsed && !mobileOpen ? child.label : undefined}
                              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[12px] transition-all ${active ? (dark ? 'bg-white/[0.10] font-semibold text-white' : 'bg-white/80 font-semibold text-[#303a55] shadow-sm') : dark ? 'text-white/55 hover:bg-white/[0.06] hover:text-white' : 'text-[#78829a] hover:bg-white/65 hover:text-[#303a55]'}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#ff5a1f]' : dark ? 'bg-white/25' : 'bg-[#aeb7ca]'}`}
                              />
                              <span>{child.label}</span>
                              {active && (
                                <span className="mr-auto h-1.5 w-1.5 rounded-full bg-[#ff5a1f]" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const active = pathname === item.href;
              return (
                <div key={item.href} className="relative">
                  {item.soon ? (
                    <div
                      title={
                        collapsed ? item.label + ' - به‌زودی' : 'این بخش در مرحله بعد ساخته می‌شود'
                      }
                      className={`flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-3 text-[13px] ${dark ? 'text-white/35' : 'text-[#a1a9bb]'} ${collapsed && !mobileOpen ? 'justify-center' : ''}`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center">
                        <AppIcon name={item.icon} size={20} />
                      </span>
                      {(!collapsed || mobileOpen) && (
                        <>
                          <span className="flex-1">{item.label}</span>
                          <span className="rounded-md bg-white/[0.07] px-2 py-1 text-[9px] text-white/40">
                            به‌زودی
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={item.href}
                      title={collapsed && !mobileOpen ? item.label : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] transition-all ${collapsed ? 'justify-center' : ''} ${active ? (dark ? 'bg-white/[0.11] font-semibold text-white shadow-inner' : 'bg-white/[0.78] font-semibold text-[#303a55] shadow-md shadow-[#8996bd]/[0.12] ring-1 ring-[#dfe5f4]') : dark ? 'text-white/65 hover:bg-white/[0.06] hover:text-white' : 'text-[#65708a] hover:bg-white/[0.65] hover:text-[#303a55]'}`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition ${active ? 'bg-[#ff5a1f] text-white shadow-lg shadow-[#ff5a1f]/25' : dark ? 'text-white/60 group-hover:text-white' : 'text-[#8490aa] group-hover:text-[#ff5a1f]'}`}
                      >
                        <AppIcon name={item.icon} size={20} />
                      </span>
                      {(!collapsed || mobileOpen) && <span className="flex-1">{item.label}</span>}
                      {active && (!collapsed || mobileOpen) && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${dark ? 'bg-[#ff7a4c]' : 'bg-[#ff5a1f]'}`}
                        />
                      )}
                    </Link>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="relative z-10 mt-auto p-3">
          {(!collapsed || mobileOpen) && (
            <div
              className={`rounded-xl border p-4 ${dark ? 'border-white/10 bg-white/[0.025]' : 'border-[#e8e3da] bg-[#f1eee8] shadow-sm shadow-black/[0.03]'}`}
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <p
                  className={`text-[11px] font-semibold ${dark ? 'text-white' : 'text-[#39445f]'}`}
                >
                  پنل مدیریت
                </p>
              </div>
              <p
                className={`mt-2 text-[10px] leading-6 ${dark ? 'text-white/40' : 'text-[#7b849a]'}`}
              >
                مدیریت محصولات، سفارش‌ها و مشتریان فروشگاه
              </p>
            </div>
          )}
          {collapsed && !mobileOpen && (
            <div className="flex justify-center pb-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" title="پنل مدیریت" />
            </div>
          )}
        </div>
      </aside>

      <div className={`relative z-10 min-h-screen transition-all duration-300 ${sidebarWidth}`}>
        <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-[#e7e2d9] bg-[#faf9f6] px-4 transition-colors dark:border-white/[0.07] dark:bg-[#191d1f] sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.matchMedia('(min-width: 1024px)').matches) {
                  setCollapsed((value) => !value);
                } else {
                  setMobileOpen(true);
                }
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e5e0d7] bg-white text-[#555d68] shadow-sm transition hover:border-[#ffb69c] hover:bg-[#fff5f0]/80 hover:text-[#ff5a1f] dark:border-white/10 dark:bg-white/[0.06] dark:text-white/70 dark:hover:bg-white/10"
              aria-label={collapsed ? 'باز کردن سایدبار' : 'جمع کردن سایدبار'}
              title={collapsed ? 'باز کردن سایدبار' : 'جمع کردن سایدبار'}
            >
              <AppIcon name="menu" />
            </button>
            <div>
              <p className="text-[14px] font-bold">{getPageTitle(pathname)}</p>
              <p className="mt-1 text-[10px] text-[#9298a2] dark:text-white/40">
                خلاصه وضعیت فروشگاه شما
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDark((value) => !value)}
              aria-label={dark ? 'فعال کردن تم روشن' : 'فعال کردن تم تاریک'}
              title={dark ? 'تم روشن' : 'تم تاریک'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e8eaee] text-[#68717d] transition hover:border-[#ffb69c] hover:bg-[#fff5f0] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
            >
              <AppIcon name={dark ? 'sun' : 'moon'} size={19} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setProfileOpen(false);
                }}
                aria-label="اعلان‌ها"
                aria-expanded={notificationsOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#e8eaee] text-[#68717d] transition hover:border-[#ffb69c] hover:bg-[#fff5f0] hover:text-[#ff5a1f] dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
              >
                <AppIcon name="bell" size={19} />
                <span className="absolute right-[9px] top-[8px] h-2 w-2 rounded-full border-2 border-white bg-[#ff5a1f] dark:border-[#171a20]" />
              </button>
              {notificationsOpen && (
                <div className="absolute left-0 top-12 z-50 w-[min(300px,calc(100vw-32px))] rounded-2xl border border-[#e9ebef] bg-white p-4 text-[#17191d] shadow-xl dark:border-white/10 dark:bg-[#20242c] dark:text-white">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold">اعلان‌ها</p>
                    <span className="rounded-full bg-[#fff0e9] px-2 py-1 text-[9px] text-[#e94b12]">
                      جدید
                    </span>
                  </div>
                  <div className="mt-4 rounded-xl bg-[#f7f8fa] p-3 dark:bg-white/[0.05]">
                    <p className="text-xs font-medium">هنوز اعلان جدیدی ندارید</p>
                    <p className="mt-1 text-[10px] leading-5 text-[#9298a2] dark:text-white/45">
                      رویدادهای مهم فروشگاه در این قسمت نمایش داده می‌شوند.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                aria-label="منوی کاربری"
                aria-expanded={profileOpen}
                className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-[#f4f5f7] dark:hover:bg-white/[0.06]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#171a20] text-xs font-bold text-white ring-2 ring-[#f0f1f3] dark:bg-[#ff5a1f] dark:ring-white/10">
                  م
                </span>
                <span className="hidden text-right sm:block">
                  <span className="block text-[11px] font-bold">مدیر فروشگاه</span>
                  <span className="mt-0.5 block text-[9px] text-[#9298a2] dark:text-white/40">
                    مدیر سیستم
                  </span>
                </span>
              </button>
              {profileOpen && (
                <div className="absolute left-0 top-12 z-50 w-52 rounded-2xl border border-[#e9ebef] bg-white p-2 text-[#17191d] shadow-xl dark:border-white/10 dark:bg-[#20242c] dark:text-white">
                  <div className="border-b border-[#eef0f2] px-3 py-2 dark:border-white/10">
                    <p className="text-xs font-bold">مدیر فروشگاه</p>
                    <p className="mt-1 text-[10px] text-[#9298a2]">حساب مدیریت</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs text-[#555d68] hover:bg-[#f5f6f8] dark:text-white/70 dark:hover:bg-white/[0.06]"
                  >
                    <AppIcon name="user" size={16} /> پروفایل کاربری
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs text-[#555d68] hover:bg-[#f5f6f8] dark:text-white/70 dark:hover:bg-white/[0.06]"
                  >
                    <AppIcon name="settings" size={16} /> تنظیمات
                  </button>
                  <div className="mt-1 border-t border-[#eef0f2] pt-1 dark:border-white/10">
                    <button
                      type="button"
                      disabled={logoutLoading}
                      onClick={() => void logout()}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-500/10"
                    >
                      <AppIcon name="logout" size={16} /> {logoutLoading ? 'در حال خروج...' : 'خروج از حساب'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-7">{children}</main>
      </div>
    </div>
  );
}
