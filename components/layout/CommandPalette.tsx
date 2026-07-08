'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { Avatar } from '@/components/ui/Avatar';
import { Icon, type IconName } from './Icons';
import { useDebounce } from '@/hooks/useDebounce';
import { useModules } from '@/hooks/useModules';
import type { Cliente, Paginated, Rol } from '@/types';

/**
 * Paleta de comandos global (Ctrl+K / ⌘K).
 * Búsqueda de clientes en vivo + navegación + acciones rápidas,
 * todo sin tocar el mouse. Detalle que separa este CRM del montón.
 */

interface Comando {
  id: string;
  titulo: string;
  hint?: string;
  icono: IconName;
  grupo: 'Ir a' | 'Acciones';
  ejecutar: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  role: Rol;
}

export function CommandPalette({ open, onClose, role }: CommandPaletteProps) {
  const router = useRouter();
  const { activos } = useModules();

  const [query, setQuery] = useState('');
  const [resaltado, setResaltado] = useState(0);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [buscando, setBuscando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const q = useDebounce(query.trim(), 250);

  // Comandos estáticos: navegación (según módulos activos) + acciones
  const comandos = useMemo<Comando[]>(() => {
    const ir = (href: string) => () => {
      router.push(href);
      onClose();
    };
    const navegacion: Comando[] = [
      { id: 'nav-dashboard', titulo: 'Dashboard', icono: 'dashboard', grupo: 'Ir a', ejecutar: ir('/') },
      { id: 'nav-clientes', titulo: 'Clientes', icono: 'users', grupo: 'Ir a', ejecutar: ir('/clientes') },
      { id: 'nav-radar', titulo: 'Radar de clientes', hint: 'riesgo de fuga y segmentos', icono: 'radar', grupo: 'Ir a', ejecutar: ir('/radar') },
      ...activos.map((m) => ({
        id: `nav-${m.id}`,
        titulo: m.nombre,
        icono: m.icono as IconName,
        grupo: 'Ir a' as const,
        ejecutar: ir(m.ruta),
      })),
      ...(role === 'ADMIN'
        ? [{ id: 'nav-config', titulo: 'Configuración', hint: 'marca, colores y módulos', icono: 'settings' as IconName, grupo: 'Ir a' as const, ejecutar: ir('/configuracion') }]
        : []),
    ];
    const acciones: Comando[] = [
      {
        id: 'act-asistente',
        titulo: 'Preguntar al asistente IA',
        hint: 'conversa con tu CRM',
        icono: 'sparkles',
        grupo: 'Acciones',
        ejecutar: () => {
          onClose();
          window.dispatchEvent(new Event('abrir-asistente'));
        },
      },
      { id: 'act-nuevo-cliente', titulo: 'Nuevo cliente', icono: 'plus', grupo: 'Acciones', ejecutar: ir('/clientes/nuevo') },
      ...(activos.some((m) => m.id === 'reservas')
        ? [{ id: 'act-reserva', titulo: 'Nueva reserva', icono: 'calendar-check' as IconName, grupo: 'Acciones' as const, ejecutar: ir('/reservas') }]
        : []),
      ...(activos.some((m) => m.id === 'agenda')
        ? [{ id: 'act-cita', titulo: 'Agendar cita', icono: 'calendar-clock' as IconName, grupo: 'Acciones' as const, ejecutar: ir('/agenda') }]
        : []),
      ...(activos.some((m) => m.id === 'marketing')
        ? [{ id: 'act-campana', titulo: 'Crear campaña', icono: 'megaphone' as IconName, grupo: 'Acciones' as const, ejecutar: ir('/marketing') }]
        : []),
    ];
    return [...navegacion, ...acciones];
  }, [activos, role, router, onClose]);

  const comandosFiltrados = useMemo(() => {
    if (!q) return comandos;
    const qLower = q.toLowerCase();
    return comandos.filter((c) => c.titulo.toLowerCase().includes(qLower));
  }, [comandos, q]);

  // Búsqueda de clientes en vivo (2+ caracteres)
  useEffect(() => {
    if (!open || q.length < 2) {
      setClientes([]);
      return;
    }
    let cancelado = false;
    setBuscando(true);
    void fetch(`/api/clientes?q=${encodeURIComponent(q)}&limit=6`, { cache: 'no-store' })
      .then(async (res) => (res.ok ? ((await res.json()) as Paginated<Cliente>) : null))
      .then((body) => {
        if (!cancelado && body) setClientes(body.data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelado) setBuscando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [q, open]);

  // Lista plana para navegación con teclado: clientes primero si hay query
  const items = useMemo(() => {
    const deClientes = clientes.map((c) => ({
      id: `cliente-${c.id}`,
      tipo: 'cliente' as const,
      cliente: c,
      ejecutar: () => {
        router.push(`/clientes/${c.id}`);
        onClose();
      },
    }));
    const deComandos = comandosFiltrados.map((c) => ({ id: c.id, tipo: 'comando' as const, comando: c, ejecutar: c.ejecutar }));
    return q.length >= 2 ? [...deClientes, ...deComandos] : deComandos;
  }, [clientes, comandosFiltrados, q, router, onClose]);

  // Reset al abrir + foco en el input
  useEffect(() => {
    if (open) {
      setQuery('');
      setClientes([]);
      setResaltado(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setResaltado(0), [items.length]);

  // Teclado dentro de la paleta
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setResaltado((i) => Math.min(i + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setResaltado((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[resaltado]?.ejecutar();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, items, resaltado, onClose]);

  if (!open || typeof document === 'undefined') return null;

  let indice = -1;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Paleta de comandos">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-line/60 bg-surface shadow-2xl animate-fade-in-up">
        {/* Input */}
        <div className="flex items-center gap-2.5 border-b border-line/60 px-4">
          <Icon name="search" className="h-4 w-4 text-content-secondary" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar clientes, ir a un módulo, ejecutar una acción..."
            className="h-12 w-full bg-transparent text-sm text-content-primary placeholder:text-content-secondary focus:outline-none"
          />
          <kbd className="hidden rounded-md border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-content-secondary sm:block">
            Esc
          </kbd>
        </div>

        {/* Resultados */}
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {q.length >= 2 && (
            <div className="mb-1">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-secondary">
                Clientes {buscando && '· buscando...'}
              </p>
              {clientes.length === 0 && !buscando && (
                <p className="px-2 pb-2 text-xs text-content-secondary">Sin coincidencias de clientes.</p>
              )}
              {clientes.map((c) => {
                indice++;
                const idx = indice;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => items[idx]?.ejecutar()}
                    onMouseEnter={() => setResaltado(idx)}
                    className={clsx(
                      'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left',
                      idx === resaltado && 'bg-surface-muted'
                    )}
                  >
                    <Avatar nombre={c.nombre} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-content-primary">{c.nombre}</span>
                      <span className="block truncate text-[11px] text-content-secondary">
                        {c.telefono ?? c.email ?? 'Sin contacto'} · {c.puntosAcumulados} pts
                      </span>
                    </span>
                    <Icon name="chevron-right" className="h-4 w-4 text-content-secondary" />
                  </button>
                );
              })}
            </div>
          )}

          {(['Ir a', 'Acciones'] as const).map((grupo) => {
            const delGrupo = comandosFiltrados.filter((c) => c.grupo === grupo);
            if (delGrupo.length === 0) return null;
            return (
              <div key={grupo} className="mb-1">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-secondary">{grupo}</p>
                {delGrupo.map((c) => {
                  indice++;
                  const idx = indice;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={c.ejecutar}
                      onMouseEnter={() => setResaltado(idx)}
                      className={clsx(
                        'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left',
                        idx === resaltado && 'bg-surface-muted'
                      )}
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                        <Icon name={c.icono} className="h-4 w-4" />
                      </span>
                      <span className="flex-1 text-sm font-medium text-content-primary">{c.titulo}</span>
                      {c.hint && <span className="text-[11px] text-content-secondary">{c.hint}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}

          {items.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-content-secondary">
              Nada por aquí. Prueba con el nombre de un cliente o un módulo.
            </p>
          )}
        </div>

        {/* Pie con ayuda de teclado */}
        <div className="flex items-center gap-3 border-t border-line/60 bg-surface-muted/60 px-4 py-2 text-[10px] text-content-secondary">
          <span><kbd className="rounded border border-line bg-surface px-1">↑↓</kbd> navegar</span>
          <span><kbd className="rounded border border-line bg-surface px-1">Enter</kbd> abrir</span>
          <span className="ml-auto">Ctrl K para abrir desde cualquier pantalla</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
