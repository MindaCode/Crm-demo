'use client';

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';

/**
 * Input y Textarea atómicos con label flotante, estado de error
 * con mensaje, e iconos opcionales a izquierda/derecha.
 */

interface BaseProps {
  /** Label flotante visible sobre el borde del campo. */
  label?: string;
  /** Mensaje de error; activa el estilo de error. */
  error?: string;
  /** Icono renderizado dentro del campo, a la izquierda. */
  iconLeft?: ReactNode;
  /** Icono renderizado dentro del campo, a la derecha. */
  iconRight?: ReactNode;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, BaseProps {}

/** Contenedor compartido: label flotante + mensaje de error. */
function FieldShell({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative w-full">
      {label && (
        <label
          htmlFor={id}
          className={clsx(
            'absolute -top-2 left-2 z-10 bg-surface px-1 text-xs font-medium',
            error ? 'text-red-600' : 'text-content-secondary'
          )}
        >
          {label}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/** Clases comunes del campo según estado de error. */
function fieldClasses(error?: string, extra?: string) {
  return clsx(
    'w-full rounded-lg border bg-surface text-sm text-content-primary placeholder:text-content-secondary',
    'focus:outline-none focus:ring-2 focus:ring-offset-0 transition-colors',
    error
      ? 'border-red-500 focus:ring-red-500'
      : 'border-line focus:border-brand-primary focus:ring-brand-primary/30',
    extra
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, iconLeft, iconRight, className, id: idProp, ...rest }, ref) => {
    const autoId = useId();
    const id = idProp ?? autoId;
    return (
      <FieldShell id={id} label={label} error={error}>
        <div className="relative">
          {iconLeft && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-secondary">
              {iconLeft}
            </span>
          )}
          <input
            ref={ref}
            id={id}
            aria-invalid={!!error}
            className={fieldClasses(
              error,
              clsx('h-10 px-3', iconLeft && 'pl-9', iconRight && 'pr-9', className)
            )}
            {...rest}
          />
          {iconRight && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-content-secondary">
              {iconRight}
            </span>
          )}
        </div>
      </FieldShell>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, BaseProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, id: idProp, ...rest }, ref) => {
    const autoId = useId();
    const id = idProp ?? autoId;
    return (
      <FieldShell id={id} label={label} error={error}>
        <textarea
          ref={ref}
          id={id}
          aria-invalid={!!error}
          className={fieldClasses(error, clsx('min-h-[88px] p-3', className))}
          {...rest}
        />
      </FieldShell>
    );
  }
);
Textarea.displayName = 'Textarea';
