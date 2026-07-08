'use client';

import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Skeleton } from './Skeleton';

/**
 * Tabla genérica del sistema de diseño.
 * - Cabeceras ordenables (callback onSort con dirección).
 * - Estado de carga con filas skeleton.
 * - Empty state con ilustración SVG inline.
 * - Scroll horizontal en mobile (overflow-x-auto).
 */

export interface Column<T> {
  /** Clave única de la columna (usada para ordenamiento). */
  key: string;
  header: string;
  /** Render de la celda para una fila. */
  cell: (row: T) => ReactNode;
  /** ¿Permite ordenar por esta columna? */
  sortable?: boolean;
  /** Clases extra para la celda (ej. text-right). */
  className?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];
  /** Clave única por fila. */
  rowKey: (row: T) => string;
  loading?: boolean;
  /** Columna ordenada actualmente y dirección. */
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
  /** Mensaje del empty state. */
  emptyMessage?: string;
}

/** Ilustración SVG inline para el empty state (caja vacía minimalista). */
function EmptyIllustration() {
  return (
    <svg className="mx-auto h-24 w-24 text-line" viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <rect x="16" y="34" width="64" height="42" rx="4" stroke="currentColor" strokeWidth="3" />
      <path d="M16 46h64" stroke="currentColor" strokeWidth="3" />
      <path d="M30 34l8-14h20l8 14" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="48" cy="61" r="6" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  sortBy,
  sortDir,
  onSort,
  onRowClick,
  emptyMessage = 'No hay registros para mostrar',
}: TableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line/60 bg-surface shadow-[var(--shadow-sm)]">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line/60">
            {columns.map((col) => (
              <th key={col.key} className={clsx('px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-content-secondary/80', col.className)}>
                {col.sortable && onSort ? (
                  <button
                    type="button"
                    onClick={() => onSort(col.key)}
                    className="inline-flex items-center gap-1 hover:text-content-primary"
                  >
                    {col.header}
                    {/* Indicador de dirección de ordenamiento */}
                    <span aria-hidden="true" className="text-xs">
                      {sortBy === col.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                    </span>
                  </button>
                ) : (
                  col.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* Estado de carga: 5 filas skeleton */}
          {loading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-${i}`} className="border-b border-line last:border-0">
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3">
                    <Skeleton className="h-4 w-3/4" />
                  </td>
                ))}
              </tr>
            ))}

          {/* Empty state */}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-12 text-center">
                <EmptyIllustration />
                <p className="mt-3 text-sm text-content-secondary">{emptyMessage}</p>
              </td>
            </tr>
          )}

          {/* Filas de datos */}
          {!loading &&
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={clsx(
                  'border-b border-line/40 last:border-0 transition-colors',
                  onRowClick && 'cursor-pointer hover:bg-brand-primary/[0.03]'
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={clsx('px-4 py-3.5', col.className)}>
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
