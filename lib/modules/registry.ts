import type { ModuleId } from '@/types';

/**
 * Registro central de módulos del producto White-Label.
 * Cada módulo declara su metadata de navegación; el Sidebar y el
 * panel de configuración se construyen a partir de este registro,
 * de modo que agregar un módulo nuevo es agregar UNA entrada aquí.
 */

/** Descriptor de un módulo activable. */
export interface ModuleDescriptor {
  id: ModuleId;
  /** Nombre visible en sidebar y panel de configuración. */
  nombre: string;
  /** Descripción corta para el panel de configuración. */
  descripcion: string;
  /** Ruta principal del módulo dentro del dashboard. */
  ruta: string;
  /** Nombre del icono (resuelto por components/layout/Icons.tsx). */
  icono: 'gift' | 'megaphone' | 'calendar-check' | 'calendar-clock';
}

/** Todos los módulos disponibles del producto, en orden de sidebar. */
export const MODULOS_DISPONIBLES: ModuleDescriptor[] = [
  {
    id: 'fidelizacion',
    nombre: 'Fidelización',
    descripcion: 'Sistema de puntos, recompensas y canjes para retener clientes.',
    ruta: '/fidelizacion',
    icono: 'gift',
  },
  {
    id: 'marketing',
    nombre: 'Marketing',
    descripcion: 'Campañas segmentadas por tags vía Email, SMS o WhatsApp.',
    ruta: '/marketing',
    icono: 'megaphone',
  },
  {
    id: 'reservas',
    nombre: 'Reservas',
    descripcion: 'Gestión de mesas y reservas en tiempo real (restaurantes).',
    ruta: '/reservas',
    icono: 'calendar-check',
  },
  {
    id: 'agenda',
    nombre: 'Agenda',
    descripcion: 'Citas con calendario semanal y catálogo de servicios.',
    ruta: '/agenda',
    icono: 'calendar-clock',
  },
];

/**
 * Indica si un módulo está activo según la configuración del tenant.
 * @param moduleId   Identificador del módulo a verificar.
 * @param activeModules Lista de módulos activos de TenantConfig.
 */
export function isModuleActive(moduleId: ModuleId, activeModules: ModuleId[]): boolean {
  return activeModules.includes(moduleId);
}

/**
 * Filtra el registro dejando solo los módulos activos del tenant,
 * preservando el orden canónico del sidebar.
 */
export function getActiveModules(activeModules: ModuleId[]): ModuleDescriptor[] {
  return MODULOS_DISPONIBLES.filter((m) => activeModules.includes(m.id));
}
