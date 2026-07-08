'use client';

import clsx from 'clsx';
import { Icon, type IconName } from '@/components/layout/Icons';
import { MODULOS_DISPONIBLES } from '@/lib/modules/registry';
import type { ModuleId } from '@/types';

/**
 * Switches de activación de módulos del producto.
 * Al alternar, el padre propaga el cambio al ThemeProvider:
 * el enlace del módulo aparece/desaparece del sidebar al instante,
 * sin recargar la página. La persistencia ocurre al guardar.
 */
export interface ModuleToggleProps {
  activeModules: ModuleId[];
  onChange: (activeModules: ModuleId[]) => void;
}

export function ModuleToggle({ activeModules, onChange }: ModuleToggleProps) {
  function toggle(id: ModuleId) {
    onChange(
      activeModules.includes(id)
        ? activeModules.filter((m) => m !== id)
        : [...activeModules, id]
    );
  }

  return (
    <ul className="divide-y divide-line">
      {MODULOS_DISPONIBLES.map((modulo) => {
        const activo = activeModules.includes(modulo.id);
        return (
          <li key={modulo.id} className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                <Icon name={modulo.icono as IconName} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-content-primary">{modulo.nombre}</p>
                <p className="truncate text-xs text-content-secondary">{modulo.descripcion}</p>
              </div>
            </div>

            {/* Switch accesible */}
            <button
              type="button"
              role="switch"
              aria-checked={activo}
              aria-label={`Módulo ${modulo.nombre}`}
              onClick={() => toggle(modulo.id)}
              className={clsx(
                'relative h-6 w-11 shrink-0 rounded-full transition-colors',
                activo ? 'bg-brand-primary' : 'bg-line'
              )}
            >
              <span
                className={clsx(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                  activo ? 'translate-x-[22px]' : 'translate-x-0.5'
                )}
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
