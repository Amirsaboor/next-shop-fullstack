import { Suspense } from 'react';
import { serverRequest } from '@/lib/api/server-request';
import DashboardCatalogStatus from '@/modules/dashboard/components/dashboard-catalog-status';
import DashboardHeader from '@/modules/dashboard/components/dashboard-header';
import DashboardLoading from '@/modules/dashboard/components/dashboard-loading';
import DashboardQuickLinks from '@/modules/dashboard/components/dashboard-quick-links';
import DashboardRecentOrders from '@/modules/dashboard/components/dashboard-recent-orders';
import DashboardSalesOverview from '@/modules/dashboard/components/dashboard-sales-overview';
import DashboardStatCards from '@/modules/dashboard/components/dashboard-stat-cards';
import type { DashboardStats } from '@/modules/dashboard/types/dashboard.types';

async function AdminDashboardContent() {
  const response = await serverRequest<DashboardStats>({
    url: '/api/admin/dashboard',
    forwardCookieNames: ['shop_session'],
    errorTitle: 'دریافت اطلاعات داشبورد',
  });

  const stats = response.data;

  if (!stats) {
    throw new Error('اطلاعات داشبورد از سرور دریافت نشد');
  }

  return (
    <div className="space-y-6">
      <DashboardHeader />
      <DashboardStatCards stats={stats} />

      <section className="grid gap-4 2xl:grid-cols-[1.55fr_1fr]">
        <DashboardSalesOverview stats={stats} />
        <DashboardQuickLinks />
      </section>

      <section className="grid gap-4 2xl:grid-cols-[1.45fr_1fr]">
        <DashboardRecentOrders orders={stats.recentOrders} />
        <DashboardCatalogStatus stats={stats} />
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
