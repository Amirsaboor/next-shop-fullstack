import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';
import { formatDashboardDate, formatDashboardNumber, formatDashboardPrice } from '@/modules/dashboard/utils/dashboard-formatters';
import type { DashboardRecentOrder } from '@/modules/dashboard/types/dashboard.types';

type DashboardRecentOrdersProps = {
  orders: DashboardRecentOrder[];
};

const orderStatusLabels: Record<DashboardRecentOrder['status'], string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  processing: 'در حال پردازش',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'مرجوع‌شده',
};

const orderStatusClasses: Record<DashboardRecentOrder['status'], string> = {
  pending_payment: 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300',
  paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  processing: 'bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300',
  shipped: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300',
  delivered: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300',
  refunded: 'bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-white/55',
};

function EmptyOrdersState() {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center border border-dashed border-[#d9d5cd] px-5 text-center dark:border-white/15">
      <span className="flex h-11 w-11 items-center justify-center bg-[#eeece6] text-[#85877f] dark:bg-white/[0.06] dark:text-white/45">
        <AppIcon name="receipt" size={20} />
      </span>
      <p className="mt-4 text-xs font-bold text-[#454943] dark:text-white/75">
        هنوز سفارشی ثبت نشده است
      </p>
      <p className="mt-2 max-w-xs text-[10px] leading-6 text-[#92938d] dark:text-white/40">
        پس از ثبت اولین سفارش، خلاصه آن در این قسمت نمایش داده می‌شود.
      </p>
    </div>
  );
}

export default function DashboardRecentOrders({ orders }: DashboardRecentOrdersProps) {
  return (
    <article className="min-w-0 border border-[#e2ded6] bg-[#faf9f6] p-4 dark:border-white/10 dark:bg-[#191d1f] sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e8e4dc] pb-4 dark:border-white/10">
        <div>
          <p className="text-[9px] font-bold tracking-[0.16em] text-[#ff5a1f]">
            LATEST ACTIVITY
          </p>
          <h2 className="mt-2 text-sm font-extrabold text-[#202326] dark:text-[#f3f0e9]">
            آخرین سفارش‌ها
          </h2>
          <p className="mt-1 text-[9px] text-[#92938d] dark:text-white/35">
            پنج سفارش ثبت‌شده اخیر
          </p>
        </div>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 text-[10px] font-bold text-[#e95120] hover:text-[#bd3c13] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff5a1f] dark:text-[#ff8058]"
        >
          مشاهده همه
          <AppIcon name="arrow" size={13} />
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="mt-4">
          <EmptyOrdersState />
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[610px] text-right">
            <thead>
              <tr className="border-b border-[#e8e4dc] text-[9px] text-[#92938d] dark:border-white/10 dark:text-white/40">
                <th scope="col" className="px-3 py-3 font-semibold">سفارش</th>
                <th scope="col" className="px-3 py-3 font-semibold">مشتری</th>
                <th scope="col" className="px-3 py-3 font-semibold">مبلغ</th>
                <th scope="col" className="px-3 py-3 font-semibold">وضعیت</th>
                <th scope="col" className="px-3 py-3 font-semibold">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order, index) => (
                <tr
                  key={order._id}
                  className="border-b border-[#eeebe5] text-[10px] last:border-0 hover:bg-[#f3f0e9] dark:border-white/[0.06] dark:hover:bg-white/[0.025]"
                >
                  <td className="whitespace-nowrap px-3 py-4">
                    <span className="text-[9px] text-[#a09d94] dark:text-white/35">
                      {formatDashboardNumber(index + 1)}
                    </span>
                    <span className="mr-2 font-bold text-[#343834] dark:text-white/85">
                      {order.orderNumber}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-[#666a64] dark:text-white/60">
                    {order.user
                      ? `${order.user.firstName ?? ''} ${order.user.lastName ?? ''}`.trim() || '—'
                      : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 font-semibold text-[#343834] dark:text-white/75">
                    {formatDashboardPrice(order.total)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <span className={`inline-flex px-2 py-1 text-[9px] font-semibold ${orderStatusClasses[order.status]}`}>
                      {orderStatusLabels[order.status]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-[9px] text-[#92938d] dark:text-white/40">
                    {formatDashboardDate(order.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
