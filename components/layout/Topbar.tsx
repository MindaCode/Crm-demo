'use client';

import { useState } from 'react';
import { Icon } from './Icons';
import { Avatar } from '@/components/ui/Avatar';
import type { User } from '@/types';

export interface TopbarProps {
  usuario: User;
  onOpenMobileNav: () => void;
  /** Abre la paleta de comandos global (Ctrl+K). */
  onOpenPalette: () => void;
}

export function Topbar({ usuario, onOpenMobileNav, onOpenPalette }: TopbarProps) {
  const [oscuro, setOscuro] = useState(false);

  function toggleModoOscuro() {
    const nuevo = !oscuro;
    setOscuro(nuevo);
    document.documentElement.classList.toggle('dark', nuevo);
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line/60 bg-surface/80 px-4 backdrop-blur-sm">
      {/* Botón menú mobile */}
      <button
        type="button"
        onClick={onOpenMobileNav}
        aria-label="Abrir menú"
        className="rounded-lg p-1.5 text-content-secondary hover:bg-surface-muted md:hidden"
      >
        <Icon name="menu" />
      </button>

      {/* Buscador global → paleta de comandos */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="hidden h-9 w-72 items-center gap-2 rounded-xl border border-line/70 bg-surface-muted/60 px-3 text-left text-xs text-content-secondary transition-colors hover:border-brand-primary/40 hover:text-content-primary md:flex"
      >
        <Icon name="search" className="h-4 w-4" />
        <span className="flex-1">Buscar clientes o comandos...</span>
        <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold">
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-2">
        {/* Búsqueda en mobile */}
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Buscar"
          className="rounded-lg p-1.5 text-content-secondary hover:bg-surface-muted md:hidden"
        >
          <Icon name="search" />
        </button>

        {/* Badge DEMO */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
          Modo Demo
        </span>

        {/* Toggle modo oscuro */}
        <button
          type="button"
          onClick={toggleModoOscuro}
          aria-label={oscuro ? 'Activar modo claro' : 'Activar modo oscuro'}
          className="rounded-lg p-1.5 text-content-secondary hover:bg-surface-muted transition-colors"
        >
          <Icon name={oscuro ? 'sun' : 'moon'} />
        </button>

        {/* Usuario */}
        <div className="flex items-center gap-2 rounded-xl border border-line/60 bg-surface px-2.5 py-1.5 shadow-[var(--shadow-xs)]">
          <Avatar nombre={usuario.nombre} size="sm" />
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold leading-none text-content-primary">{usuario.nombre}</p>
            <p className="mt-0.5 text-[11px] leading-none text-content-secondary">Administrador</p>
          </div>
        </div>
      </div>
    </header>
  );
}
