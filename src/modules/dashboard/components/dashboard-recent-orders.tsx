import AppIcon from '@/components/ui/AppIcon';
import Link from 'next/link';
import { formatDashboardDate, formatDashboardPrice } from '@/modules/dashboard/utils/dashboard-formatters';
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

function EmptyOrdersState() {
  return (
    <div className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#e5e8ed] bg-white/45 px-5 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.035]">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#a1a7b0] shadow-sm dark:bg-white/[0.06] dark:text-white/40">
        <AppIcon name="activity" size={23} />
      </span>
      <p className="mt-4 text-xs font-semibold text-[#515966] dark:text-white/75">
        هنوز سفارشی ثبت نشده است
      </p>
      <p className="mt-2 max-w-sm text-[10px] leading-6 text-[#969da7] dark:text-white/40">
        پس از ثبت اولین سفارش، اطلاعات آن در این قسمت نمایش داده می‌شود.
      </p>
    </div>
  );
}

export default function DashboardRecentOrders({ orders }: DashboardRecentOrdersProps) {
  return (
    <article className="relative isolate overflow-hidden rounded-2xl border border-white/85 bg-white/70 p-5 shadow-[0_8px_30px_rgba(18,20,23,0.05)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#20242c]/70 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#252a31] dark:text-white">آخرین سفارش‌ها</h2>
          <p className="mt-1 text-[10px] text-[#9299a3] dark:text-white/40">
            پنج سفارش ثبت‌شده اخیر
          </p>
        </div>
        <Link
          href="/admin/orders"
          className="text-[10px] font-semibold text-[#ff5a1f] transition hover:text-[#d9430e]"
        >
          مشاهده همه
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="mt-5">
          <EmptyOrdersState />
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-right">
            <thead>
              <tr className="border-b border-[#eef0f3] text-[10px] text-[#9299a3] dark:border-white/[0.07] dark:text-white/40">
                <th className="px-3 py-3 font-medium">شماره سفارش</th>
                <th className="px-3 py-3 font-medium">مشتری</th>
                <th className="px-3 py-3 font-medium">مبلغ</th>
                <th className="px-3 py-3 font-medium">وضعیت</th>
                <th className="px-3 py-3 font-medium">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order._id}
                  className="border-b border-[#f1f2f4] text-[10px] last:border-0 dark:border-white/[0.05]"
                >
                  <td className="whitespace-nowrap px-3 py-4 font-semibold text-[#343941] dark:text-white/85">
                    {order.orderNumber}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-[#68717d] dark:text-white/60">
                    {order.user
                      ? `${order.user.firstName ?? ''} ${order.user.lastName ?? ''}`.trim() || '—'
                      : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-[#343941] dark:text-white/75">
                    {formatDashboardPrice(order.total)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <span className="rounded-lg bg-[#f3f4f6] px-2 py-1 text-[9px] text-[#68717d] dark:bg-white/[0.07] dark:text-white/65">
                      {orderStatusLabels[order.status]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-4 text-[#9299a3] dark:text-white/40">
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
