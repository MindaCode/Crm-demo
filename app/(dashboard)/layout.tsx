import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getUsuarioActual } from '@/lib/auth/session';
import { getTenantConfig } from '@/lib/tenant/config';
import { ThemeProvider } from '@/lib/theme/provider';
import { ToastProvider } from '@/components/ui/Toast';
import { DashboardShell } from '@/components/layout/DashboardShell';

/**
 * Layout del dashboard (Server Component).
 * - Verifica la sesión con Supabase Auth; sin sesión → /login.
 * - Precarga la configuración White-Label en el servidor para evitar
 *   "flash" de colores por defecto en el primer render.
 */
// Sesión y configuración se resuelven por request (cookies + DB)
export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect('/login');
  const config = await getTenantConfig();

  return (
    <ThemeProvider initialConfig={config}>
      <ToastProvider>
        <DashboardShell usuario={usuario}>{children}</DashboardShell>
      </ToastProvider>
    </ThemeProvider>
  );
}
