import { Suspense } from 'react';
import DashboardCatalogStatus from '@/modules/dashboard/components/dashboard-catalog-status';
import DashboardHeader from '@/modules/dashboard/components/dashboard-header';
import DashboardLoading from '@/modules/dashboard/components/dashboard-loading';
import DashboardQuickLinks from '@/modules/dashboard/components/dashboard-quick-links';
import DashboardRecentOrders from '@/modules/dashboard/components/dashboard-recent-orders';
import DashboardSalesOverview from '@/modules/dashboard/components/dashboard-sales-overview';
import DashboardStatCards from '@/modules/dashboard/components/dashboard-stat-cards';
import { getAdminDashboardStats } from '@/modules/dashboard/services/dashboard.service';

async function AdminDashboardContent() {
  const stats = await getAdminDashboardStats();

  if (!stats) {
    throw new Error('اطلاعات داشبورد از سرور دریافت نشد');
  }

  return (
    <div className="space-y-7 sm:space-y-8">
      <DashboardHeader />
      <DashboardStatCards stats={stats} />

      <section className="grid items-stretch gap-4 2xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.8fr)]">
        <DashboardSalesOverview stats={stats} />
        <DashboardQuickLinks />
      </section>

      <section className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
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
