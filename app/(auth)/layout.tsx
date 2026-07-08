import type { ReactNode } from 'react';
import { getTenantConfig } from '@/lib/tenant/config';
import { ThemeProvider } from '@/lib/theme/provider';

/**
 * Layout de autenticación: pantalla centrada con la marca del tenant.
 * También envuelve con ThemeProvider para que el login luzca los
 * colores White-Label del negocio.
 */

// La configuración del tenant se lee de la DB en cada request:
// evita que Next intente prerenderizar /login en build sin conexión.
export const dynamic = 'force-dynamic';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const config = await getTenantConfig();

  return (
    <ThemeProvider initialConfig={config}>
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-4">
        {children}
      </div>
    </ThemeProvider>
  );
}
