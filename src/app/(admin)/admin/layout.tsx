import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';

import AdminShell from '@/components/admin/AdminShell';
import { AppError } from '@/lib/errors/app-error';
import { requireAdmin } from '@/lib/auth/require-admin';

async function AdminLayoutContent({ children }: { children: ReactNode }) {
  // Admin pages depend on the current session and token expiration time.
  // Wait for a real request before verifying the session.
  await connection();

  try {
    await requireAdmin();
  } catch (error) {
    // Redirect unauthenticated, inactive, or non-admin users to the home page.
    if (error instanceof AppError && [401, 403, 404].includes(error.statusCode)) {
      redirect('/login');
    }

    // Database and unexpected server errors should remain visible to error handling.
    throw error;
  }

  return <AdminShell>{children}</AdminShell>;
}

function AdminLayoutLoading() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[#f5f6f8] dark:bg-[#101216]"
      aria-label="در حال بررسی دسترسی"
      aria-busy="true"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#ff5a1f]/20 border-t-[#ff5a1f]" />
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLayoutLoading />}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
