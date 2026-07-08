import clsx from 'clsx';
import { colorPorHash, getIniciales } from '@/lib/utils/formatters';

/**
 * Avatar circular con fallback a iniciales coloreadas.
 * El color de fondo es determinístico por hash del nombre,
 * de modo que cada cliente conserva siempre el mismo color.
 */
export interface AvatarProps {
  nombre: string;
  /** URL de imagen opcional; si falta se muestran las iniciales. */
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const TAMANOS = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-xl',
} as const;

export function Avatar({ nombre, src, size = 'md' }: AvatarProps) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatar externo de tamaño fijo
      <img
        src={src}
        alt={nombre}
        className={clsx('rounded-full object-cover', TAMANOS[size])}
      />
    );
  }

  return (
    <span
      aria-label={nombre}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        TAMANOS[size]
      )}
      style={{ backgroundColor: colorPorHash(nombre) }}
    >
      {getIniciales(nombre)}
    </span>
  );
}
