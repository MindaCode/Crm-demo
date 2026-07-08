'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { Icon, type IconName } from './Icons';
import { useModules } from '@/hooks/useModules';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { Rol } from '@/types';

/**
 * Sidebar principal del dashboard.
 * - Desktop: 240px fijo, colapsable a 64px (solo iconos).
 * - Los enlaces de módulos se derivan del registro + módulos activos:
 *   desactivar un módulo en configuración lo quita al instante.
 * - El logo y nombre de marca provienen del ThemeProvider (White-Label).
 */

interface NavItem {
  href: string;
  label: string;
  icono: IconName;
}

export interface SidebarProps {
  /** Rol del usuario autenticado: Configuración solo para ADMIN. */
  role: Rol;
  /** ¿Está colapsado (solo iconos)? */
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Sidebar({ role, collapsed, onToggleCollapsed }: SidebarProps) {
  const pathname = usePathname();
  const { config } = useTenantConfig();
  const { activos } = useModules();

  // Navegación: fijos + módulos activos + configuración (solo ADMIN)
  const items: NavItem[] = [
    { href: '/', label: 'Dashboard', icono: 'dashboard' },
    { href: '/clientes', label: 'Clientes', icono: 'users' },
    { href: '/radar', label: 'Radar', icono: 'radar' },
    ...activos.map((m) => ({ href: m.ruta, label: m.nombre, icono: m.icono as IconName })),
    ...(role === 'ADMIN'
      ? [{ href: '/configuracion', label: 'Configuración', icono: 'settings' as IconName }]
      : []),
  ];

  /** ¿La ruta actual pertenece a este item? (prefijo para subrutas). */
  function esActivo(href: string): boolean {
    return href === '/' ? pathname === '/' : pathname.startsWith(href);
  }

  return (
    <aside
      className={clsx(
        'hidden h-screen shrink-0 flex-col transition-all duration-200 md:flex',
        'border-r border-white/[0.06]',
        collapsed ? 'w-16' : 'w-60'
      )}
      // El fondo deriva del color White-Label del tenant (nada hardcodeado)
      style={{
        background:
          'linear-gradient(180deg, var(--color-sidebar-bg) 0%, color-mix(in srgb, var(--color-sidebar-bg) 82%, var(--color-brand-primary)) 100%)',
      }}
    >
      {/* Marca White-Label */}
      <div className="flex h-16 items-center gap-3 px-4 border-b border-white/[0.06]">
        {config.logoUrl ? (
          <Image
            src={config.logoUrl}
            alt={config.brandName}
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg object-contain"
          />
        ) : (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))' }}
            aria-hidden="true"
          >
            {config.brandName.charAt(0)}
          </span>
        )}
        {!collapsed && (
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">{config.brandName}</span>
            <span className="block text-[10px] font-medium tracking-widest text-white/30 uppercase">CRM</span>
          </div>
        )}
      </div>

      {/* Navegación */}
      <nav className="flex-1 space-y-0.5 px-2 py-4 overflow-y-auto" aria-label="Navegación principal">
        {items.map((item) => {
          const activo = esActivo(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                activo
                  ? 'text-white'
                  : 'text-white/50 hover:bg-white/[0.06] hover:text-white/90',
                collapsed && 'justify-center px-2'
              )}
              style={
                activo
                  ? {
                      background: 'linear-gradient(135deg, var(--color-brand-primary), var(--color-brand-secondary))',
                      boxShadow: '0 0 16px color-mix(in srgb, var(--color-brand-primary) 35%, transparent)',
                    }
                  : {}
              }
            >
              <Icon name={item.icono} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Toggle de colapso */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? 'Expandir sidebar' : 'Colapsar sidebar'}
        className="flex items-center justify-center gap-2 border-t border-white/[0.06] py-4 text-white/30 hover:text-white/70 transition-colors"
      >
        <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} />
        {!collapsed && <span className="text-xs">Colapsar</span>}
      </button>
    </aside>
  );
}
