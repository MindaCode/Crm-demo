'use client';

import { useTheme } from '@/lib/theme/provider';
import type { TenantConfig } from '@/types';

/**
 * Hook de conveniencia para acceder a la configuración del tenant.
 * Es un alias semántico sobre useTheme(): la configuración White-Label
 * vive en el ThemeProvider para que un solo estado alimente colores,
 * marca y módulos de forma consistente.
 */
export function useTenantConfig(): {
  config: TenantConfig;
  loading: boolean;
  updateConfig: (partial: Partial<TenantConfig>) => void;
  refresh: () => Promise<void>;
} {
  const { config, loading, updateTheme, refresh } = useTheme();
  return { config, loading, updateConfig: updateTheme, refresh };
}
