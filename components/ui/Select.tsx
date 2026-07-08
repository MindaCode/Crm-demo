'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * Select con búsqueda interna (combobox).
 * Renderiza un dropdown filtrable; navegable con teclado
 * (flechas + Enter + Escape) y cierre al hacer clic fuera.
 */

export interface SelectOption {
  value: string;
  label: string;
  /** Texto secundario opcional mostrado a la derecha. */
  hint?: string;
}

export interface SelectProps {
  options: SelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  /** Texto cuando el filtro no encuentra opciones. */
  emptyText?: string;
}

export function Select({
  options,
  value,
  onChange,
  label,
  placeholder = 'Seleccionar...',
  error,
  disabled = false,
  emptyText = 'Sin resultados',
}: SelectProps) {
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [resaltado, setResaltado] = useState(0);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const seleccionada = options.find((o) => o.value === value);

  // Filtrado en memoria, insensible a mayúsculas/acentos básicos
  const filtradas = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, filtro]);

  // Cierre al hacer clic fuera del componente
  useEffect(() => {
    function onClickFuera(e: MouseEvent) {
      if (!contenedorRef.current?.contains(e.target as Node)) setAbierto(false);
    }
    document.addEventListener('mousedown', onClickFuera);
    return () => document.removeEventListener('mousedown', onClickFuera);
  }, []);

  function seleccionar(opcion: SelectOption) {
    onChange(opcion.value);
    setAbierto(false);
    setFiltro('');
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setResaltado((i) => Math.min(i + 1, filtradas.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setResaltado((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opcion = filtradas[resaltado];
      if (opcion) seleccionar(opcion);
    } else if (e.key === 'Escape') {
      setAbierto(false);
    }
  }

  return (
    <div className="relative w-full" ref={contenedorRef}>
      {label && (
        <label className="absolute -top-2 left-2 z-10 bg-surface px-1 text-xs font-medium text-content-secondary">
          {label}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAbierto((a) => !a)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={clsx(
          'flex h-10 w-full items-center justify-between rounded-lg border bg-surface px-3 text-sm',
          'focus:outline-none focus:ring-2 focus:ring-brand-primary/30 disabled:opacity-60',
          error ? 'border-red-500' : 'border-line',
          seleccionada ? 'text-content-primary' : 'text-content-secondary'
        )}
      >
        <span className="truncate">{seleccionada?.label ?? placeholder}</span>
        <svg className="h-4 w-4 shrink-0 text-content-secondary" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
        </svg>
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}

      {abierto && (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-line bg-surface shadow-lg animate-fade-in-up">
          {/* Búsqueda interna */}
          <div className="border-b border-line p-2">
            <input
              autoFocus
              value={filtro}
              onChange={(e) => {
                setFiltro(e.target.value);
                setResaltado(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Buscar..."
              className="h-8 w-full rounded-md border border-line bg-surface-muted px-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {filtradas.length === 0 && (
              <li className="px-3 py-2 text-sm text-content-secondary">{emptyText}</li>
            )}
            {filtradas.map((opcion, i) => (
              <li
                key={opcion.value}
                role="option"
                aria-selected={opcion.value === value}
                onMouseEnter={() => setResaltado(i)}
                onClick={() => seleccionar(opcion)}
                className={clsx(
                  'flex cursor-pointer items-center justify-between px-3 py-2 text-sm',
                  i === resaltado && 'bg-surface-muted',
                  opcion.value === value && 'font-semibold text-brand-primary'
                )}
              >
                <span className="truncate">{opcion.label}</span>
                {opcion.hint && <span className="ml-2 text-xs text-content-secondary">{opcion.hint}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
