'use client';

import { useEffect, useState } from 'react';

/**
 * Devuelve el valor con un retraso (debounce).
 * Usado por la búsqueda en tiempo real de clientes (300 ms).
 */
export function useDebounce<T>(valor: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(valor);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(valor), delayMs);
    return () => clearTimeout(timer);
  }, [valor, delayMs]);

  return debounced;
}
