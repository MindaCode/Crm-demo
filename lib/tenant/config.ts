import { prisma } from '@/lib/prisma/client';
import { modoDemo } from '@/lib/demo/mode';
import { demoTenant } from '@/lib/demo/store';
import type { Currency, ModuleId, TenantConfig } from '@/types';

const DEFAULT_CONFIG: TenantConfig = {
  id: 'default',
  brandName: 'Minda CRM',
  logoUrl: null,
  primaryColor: '#0f766e',
  secondaryColor: '#134e4a',
  accentColor: '#f59e0b',
  sidebarBg: '#0c1210',
  currency: 'PEN' as Currency,
  activeModules: ['agenda', 'reservas', 'fidelizacion', 'marketing'] as ModuleId[],
};

/**
 * Acceso server-side a la configuración del tenant.
 * En modelo single-tenant existe una sola fila; si no existiera
 * (instancia recién creada sin migración de seed), se crea con defaults.
 * Si la base de datos no está disponible, devuelve configuración por defecto.
 */
export async function getTenantConfig(): Promise<TenantConfig> {
  try {
    // Modo demo: la marca del negocio ficticio vive en el store en memoria
    if (await modoDemo()) return demoTenant();

    let config = await prisma.tenantConfig.findFirst();

    // Autocuración: garantiza que la instancia siempre tenga configuración
    if (!config) {
      config = await prisma.tenantConfig.create({ data: {} });
    }

    return {
      id: config.id,
      brandName: config.brandName,
      logoUrl: config.logoUrl,
      primaryColor: config.primaryColor,
      secondaryColor: config.secondaryColor,
      accentColor: config.accentColor,
      sidebarBg: config.sidebarBg,
      currency: config.currency as Currency,
      activeModules: config.activeModules as ModuleId[],
    };
  } catch {
    // Base de datos no disponible (ej. pooler aún provisionando) — usar defaults
    return DEFAULT_CONFIG;
  }
}
