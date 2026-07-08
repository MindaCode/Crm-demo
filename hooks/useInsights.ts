'use client';

import { useCallback, useEffect, useState } from 'react';
import type { InsightClienteDetalle, RadarData } from '@/types';

/**
 * Hooks de datos del motor de insights (Radar de clientes).
 * - useRadar: lectura completa del negocio (segmentos, prioridades, pulso).
 * - useInsightCliente: lectura individual para el perfil.
 */

export function useRadar() {
  const [data, setData] = useState<RadarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch('/api/insights', { cache: 'no-store' });
      if (!res.ok) throw new Error('Error al calcular el radar');
      setData(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, loading, error, refetch };
}

export function useInsightCliente(clienteId: string) {
  const [insight, setInsight] = useState<InsightClienteDetalle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelado = false;
    setLoading(true);
    void fetch(`/api/insights?clienteId=${clienteId}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const body: InsightClienteDetalle = await res.json();
        if (!cancelado) setInsight(body);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [clienteId]);

  return { insight, loading };
}
