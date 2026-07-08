'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { Icon, type IconName } from './Icons';
import { useModules } from '@/hooks/useModules';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { Rol } from '@/types';

/**
 * Navegación mobile: drawer lateral con overlay (< 768px).
 * Reusa la misma derivación de items que el Sidebar de desktop.
 */
export interface MobileNavProps {
  role: Rol;
  open: boolean;
  onClose: () => void;
}

export function MobileNav({ role, open, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const { config } = useTenantConfig();
  const { activos } = useModules();

  const items: { href: string; label: string; icono: IconName }[] = [
    { href: '/', label: 'Dashboard', icono: 'dashboard' },
    { href: '/clientes', label: 'Clientes', icono: 'users' },
    { href: '/radar', label: 'Radar', icono: 'radar' },
    ...activos.map((m) => ({ href: m.ruta, label: m.nombre, icono: m.icono as IconName })),
    ...(role === 'ADMIN'
      ? [{ href: '/configuracion', label: 'Configuración', icono: 'settings' as IconName }]
      : []),
  ];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
      {/* Overlay oscuro: clic fuera cierra el drawer */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />

      <aside className="absolute left-0 top-0 flex h-full w-64 flex-col bg-sidebar-bg text-white shadow-xl">
        <div className="flex h-16 items-center justify-between px-4">
          <span className="truncate text-sm font-semibold">{config.brandName}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="rounded-md p-1 text-white/70 hover:text-white"
          >
            <Icon name="close" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-2 py-4" aria-label="Navegación móvil">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={clsx(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm',
                (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href))
                  ? 'bg-brand-primary text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              )}
            >
              <Icon name={item.icono} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>
    </div>
  );
}
