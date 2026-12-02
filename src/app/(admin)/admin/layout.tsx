import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import AdminShell from '@/components/admin/AdminShell';
import { AppError } from '@/lib/errors/app-error';
import { requireAdmin } from '@/lib/auth/require-admin';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    // Redirect unauthenticated, inactive, or non-admin users to the home page.
    if (error instanceof AppError && [401, 403, 404].includes(error.statusCode)) {
      redirect('/');
    }

    // Database and unexpected server errors should remain visible to error handling.
    throw error;
  }

  return <AdminShell>{children}</AdminShell>;
}
