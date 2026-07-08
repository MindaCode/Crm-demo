'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import { CommandPalette } from './CommandPalette';
import { AsistentePanel } from '@/components/asistente/AsistentePanel';
import type { User } from '@/types';

/**
 * Shell cliente del dashboard: orquesta el estado de UI compartido
 * (sidebar colapsado, drawer mobile, paleta de comandos) alrededor
 * del contenido. En tablet (768–1023px) el sidebar inicia colapsado.
 */
export function DashboardShell({
  usuario,
  children,
}: {
  usuario: User;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Colapsa por defecto en viewport de tablet (una sola vez al montar)
  useEffect(() => {
    if (window.innerWidth >= 768 && window.innerWidth < 1024) {
      setCollapsed(true);
    }
  }, []);

  // Atajo global: Ctrl+K / ⌘K abre la paleta de comandos
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((abierta) => !abierta);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        role={usuario.role}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
      />
      <MobileNav role={usuario.role} open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          usuario={usuario}
          onOpenMobileNav={() => setMobileOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} role={usuario.role} />

      {/* Copiloto IA — botón flotante disponible en todo el dashboard */}
      <AsistentePanel />
    </div>
  );
}
