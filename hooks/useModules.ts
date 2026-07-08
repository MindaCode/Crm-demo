'use client';

import { useMemo } from 'react';
import { useTenantConfig } from './useTenantConfig';
import {
  getActiveModules,
  isModuleActive,
  MODULOS_DISPONIBLES,
  type ModuleDescriptor,
} from '@/lib/modules/registry';
import type { ModuleId } from '@/types';

/**
 * Hook de acceso al estado de módulos del tenant.
 * El sidebar y las páginas condicionales (reservas, agenda) lo usan
 * para mostrar/ocultar funcionalidad sin recargar la página: al
 * actualizar TenantConfig en el ThemeProvider, todos los consumidores
 * re-renderizan al instante.
 */
export function useModules(): {
  /** Módulos activos en orden canónico de sidebar. */
  activos: ModuleDescriptor[];
  /** Catálogo completo de módulos del producto. */
  disponibles: ModuleDescriptor[];
  /** ¿Está activo el módulo dado? */
  isActive: (id: ModuleId) => boolean;
} {
  const { config } = useTenantConfig();

  const activos = useMemo(
    () => getActiveModules(config.activeModules),
    [config.activeModules]
  );

  return {
    activos,
    disponibles: MODULOS_DISPONIBLES,
    isActive: (id: ModuleId) => isModuleActive(id, config.activeModules),
  };
}
