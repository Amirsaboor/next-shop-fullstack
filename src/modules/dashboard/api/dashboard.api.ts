import { serverRequest } from '@/lib/api/server-request';
import type { DashboardStats } from '../types/dashboard.types';

export async function getDashboardStats() {
  const response = await serverRequest<DashboardStats>({
    url: '/api/admin/dashboard',
    forwardCookieNames: ['shop_session'],
    errorTitle: 'دریافت اطلاعات داشبورد',
  });

  return response.data;
}
