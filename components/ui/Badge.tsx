import type { ReactNode } from 'react';

/**
 * Badge con color dinámico recibido por prop.
 * El color llega como hex (ej. de un Tag) y se aplica con un fondo
 * translúcido del mismo tono para mantener contraste de lectura.
 */
export interface BadgeProps {
  children: ReactNode;
  /** Color hexadecimal base, ej. "#6366F1". */
  color?: string;
  /** Callback opcional de cierre (muestra una "x"). */
  onRemove?: () => void;
}

export function Badge({ children, color = '#6366F1', onRemove }: BadgeProps) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
      // Fondo al 15% de opacidad y texto al 100% del color del tag
      style={{ backgroundColor: `${color}26`, color }}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Quitar"
          className="ml-0.5 rounded-full leading-none hover:opacity-70"
        >
          ×
        </button>
      )}
    </span>
  );
}
