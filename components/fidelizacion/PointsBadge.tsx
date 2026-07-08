'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * Badge de puntos con animación "pop" cuando el saldo aumenta.
 * Compara el valor anterior con un ref para detectar incrementos.
 */
export function PointsBadge({ puntos }: { puntos: number }) {
  const anterior = useRef(puntos);
  const [animar, setAnimar] = useState(false);

  useEffect(() => {
    if (puntos > anterior.current) {
      setAnimar(true);
      const timer = setTimeout(() => setAnimar(false), 500);
      anterior.current = puntos;
      return () => clearTimeout(timer);
    }
    anterior.current = puntos;
  }, [puntos]);

  return (
    <p
      className={clsx(
        'text-lg font-bold text-brand-accent',
        animar && 'animate-points-pop'
      )}
    >
      {puntos.toLocaleString('es-PE')}
    </p>
  );
}
