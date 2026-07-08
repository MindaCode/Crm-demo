'use client';

import { useMemo } from 'react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/layout/Icons';
import { useInsightCliente } from '@/hooks/useInsights';
import type { SegmentoCliente } from '@/types';

/**
 * Panel de inteligencia del perfil: cómo se comporta ESTE cliente.
 * - Segmento y riesgo calculados contra su propia cadencia.
 * - Heatmap de visitas de las últimas 16 semanas (estilo GitHub).
 * - Mejor momento para contactarlo.
 */

const SEGMENTOS: Record<SegmentoCliente, { label: string; color: string }> = {
  CAMPEON:    { label: 'Campeón',    color: '#f59e0b' },
  LEAL:       { label: 'Leal',       color: '#10b981' },
  PROMETEDOR: { label: 'Prometedor', color: '#0ea5e9' },
  NUEVO:      { label: 'Nuevo',      color: '#8b5cf6' },
  OCASIONAL:  { label: 'Ocasional',  color: '#64748b' },
  EN_RIESGO:  { label: 'En riesgo',  color: '#f97316' },
  DORMIDO:    { label: 'Dormido',    color: '#ef4444' },
};

const SEMANAS = 16;
const DIA_MS = 86_400_000;
const DIAS_LABEL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'] as const;

/** Matriz semana×día con conteo de visitas de las últimas 16 semanas. */
function usarMatrizVisitas(fechas: string[]): { celdas: number[][]; max: number } {
  return useMemo(() => {
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    // El grid termina en el sábado de esta semana
    const finGrid = new Date(hoy.getTime() + (6 - hoy.getDay()) * DIA_MS);
    const inicioGrid = new Date(finGrid.getTime() - (SEMANAS * 7 - 1) * DIA_MS);

    const celdas: number[][] = Array.from({ length: SEMANAS }, () => Array(7).fill(0) as number[]);
    let max = 1;
    for (const iso of fechas) {
      const f = new Date(iso);
      if (isNaN(f.getTime()) || f < inicioGrid || f > finGrid) continue;
      const dias = Math.floor((f.getTime() - inicioGrid.getTime()) / DIA_MS);
      const semana = Math.floor(dias / 7);
      const dia = f.getDay();
      const fila = celdas[semana];
      if (fila) {
        fila[dia] = (fila[dia] ?? 0) + 1;
        max = Math.max(max, fila[dia] ?? 0);
      }
    }
    return { celdas, max };
  }, [fechas]);
}

export function ClientInsightCard({ clienteId }: { clienteId: string }) {
  const { insight, loading } = useInsightCliente(clienteId);
  const { celdas, max } = usarMatrizVisitas(insight?.fechasVisitas ?? []);

  if (loading) {
    return (
      <Card title="Comportamiento del cliente">
        <Skeleton className="h-32 w-full" />
      </Card>
    );
  }
  if (!insight) return null;

  const meta = SEGMENTOS[insight.segmento];

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-content-primary">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
            <Icon name="radar" className="h-4 w-4" />
          </span>
          Comportamiento del cliente
        </h3>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
          style={{ backgroundColor: `${meta.color}1f`, color: meta.color }}
        >
          {meta.label}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-content-secondary">{insight.explicacion}</p>

      {/* Métricas de ritmo */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-surface-muted/70 p-2.5 text-center">
          <p className="text-lg font-bold tabular-nums text-content-primary">
            {insight.cadenciaDias !== null ? `~${insight.cadenciaDias}d` : '—'}
          </p>
          <p className="text-[10px] text-content-secondary">ritmo de visita</p>
        </div>
        <div className="rounded-xl bg-surface-muted/70 p-2.5 text-center">
          <p className="text-lg font-bold tabular-nums text-content-primary">
            {insight.diasSinVenir !== null ? `${insight.diasSinVenir}d` : '—'}
          </p>
          <p className="text-[10px] text-content-secondary">desde su última visita</p>
        </div>
        <div className="rounded-xl bg-surface-muted/70 p-2.5 text-center">
          <p className="text-lg font-bold tabular-nums" style={{ color: meta.color }}>
            {insight.riesgo}%
          </p>
          <p className="text-[10px] text-content-secondary">riesgo de fuga</p>
        </div>
      </div>

      {/* Heatmap de visitas (16 semanas) */}
      <div className="mt-4">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-content-secondary">
          Últimas {SEMANAS} semanas
        </p>
        <div className="flex gap-1 overflow-x-auto pb-1">
          <div className="mr-0.5 grid grid-rows-7 gap-[3px] text-right">
            {DIAS_LABEL.map((d, i) => (
              <span key={i} className="flex h-2.5 items-center text-[8px] leading-none text-content-secondary">
                {i % 2 === 1 ? d : ''}
              </span>
            ))}
          </div>
          {celdas.map((semana, s) => (
            <div key={s} className="grid grid-rows-7 gap-[3px]">
              {semana.map((cuenta, d) => (
                <span
                  key={d}
                  title={cuenta > 0 ? `${cuenta} visita${cuenta > 1 ? 's' : ''}` : undefined}
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{
                    backgroundColor:
                      cuenta === 0
                        ? 'color-mix(in srgb, var(--color-border) 55%, transparent)'
                        : `color-mix(in srgb, var(--color-brand-primary) ${35 + Math.round((cuenta / max) * 65)}%, transparent)`,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {insight.mejorMomento && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-brand-primary/[0.06] px-3 py-2 text-[11px] text-content-primary">
          <Icon name="clock" className="h-3.5 w-3.5 text-brand-primary" />
          Suele venir <strong>{insight.mejorMomento}</strong> — el mejor momento para contactarlo.
        </p>
      )}
    </Card>
  );
}
