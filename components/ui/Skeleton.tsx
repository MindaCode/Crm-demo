import clsx from 'clsx';

/**
 * Skeleton de carga: bloque pulsante con dimensiones configurables
 * vía className (w-*, h-*). Usado por Table y páginas en suspense.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={clsx('animate-pulse rounded-md bg-line/70', className)}
    />
  );
}
