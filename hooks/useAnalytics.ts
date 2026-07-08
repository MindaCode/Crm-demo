'use client';

import { useEffect, useState } from 'react';
import type { AnalyticsData } from '@/types';

/** Rango temporal soportado por el dashboard. */
export type AnalyticsRange = '30d' | '90d' | '180d';

/**
 * Hook de datos del dashboard de analíticas.
 * Una sola llamada trae KPIs y los tres gráficos.
 */
export function useAnalytics(range: AnalyticsRange) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setLoading(true);

    void fetch(`/api/analytics?range=${range}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Error al cargar analíticas');
        const body: AnalyticsData = await res.json();
        if (!cancelado) {
          setData(body);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelado) setError(e instanceof Error ? e.message : 'Error desconocido');
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });

    return () => {
      cancelado = true;
    };
  }, [range]);

  return { data, loading, error };
}
