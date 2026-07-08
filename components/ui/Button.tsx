'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

/**
 * Botón atómico del sistema de diseño.
 * Variantes: primary (marca), secondary, ghost, danger.
 * Tamaños: sm, md, lg. Soporta estado loading con spinner inline.
 */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Muestra spinner y deshabilita el botón. */
  loading?: boolean;
}

const VARIANTES: Record<Variant, string> = {
  // El primario toma SIEMPRE los colores del tenant (White-Label real)
  primary:
    'bg-[linear-gradient(135deg,var(--color-brand-primary),var(--color-brand-secondary))] text-white hover:opacity-90 shadow-[0_2px_8px_color-mix(in_srgb,var(--color-brand-primary)_35%,transparent)] focus-visible:ring-brand-primary',
  secondary:
    'bg-surface border border-line/80 text-content-primary hover:bg-surface-muted hover:border-brand-primary/30 focus-visible:ring-brand-primary',
  ghost:
    'bg-transparent text-content-secondary hover:bg-surface-muted hover:text-content-primary focus-visible:ring-brand-primary',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-[0_2px_8px_rgba(239,68,68,0.25)] focus-visible:ring-red-600',
};

const TAMANOS: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
  lg: 'h-11 px-6 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTES[variant],
        TAMANOS[size],
        className
      )}
      {...rest}
    >
      {loading && (
        /* Spinner inline accesible */
        <svg
          className="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
          <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
      {children}
    </button>
  )
);

Button.displayName = 'Button';
