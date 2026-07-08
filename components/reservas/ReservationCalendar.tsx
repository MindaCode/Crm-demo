'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { toISODate } from '@/lib/utils/formatters';

/**
 * Selector de fecha con indicadores de ocupación (14 días).
 * Color por nivel de ocupación respecto al total de mesas:
 * verde < 50 %, amarillo 50–85 %, rojo > 85 %.
 */
export interface ReservationCalendarProps {
  fechaSeleccionada: string;
  onSelect: (fecha: string) => void;
  /** Se incrementa para forzar recarga del resumen (tras crear reserva). */
  refreshKey?: number;
}

interface ResumenDia {
  fecha: string;
  reservas: number;
}

export function ReservationCalendar({
  fechaSeleccionada,
  onSelect,
  refreshKey = 0,
}: ReservationCalendarProps) {
  const [totalMesas, setTotalMesas] = useState(0);
  const [porDia, setPorDia] = useState<Map<string, number>>(new Map());

  const hoy = toISODate(new Date());

  useEffect(() => {
    void fetch(`/api/reservas?resumen=${hoy}&dias=14`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { totalMesas: number; dias: ResumenDia[] } | null) => {
        if (!body) return;
        setTotalMesas(body.totalMesas);
        setPorDia(new Map(body.dias.map((d) => [d.fecha, d.reservas])));
      });
  }, [hoy, refreshKey]);

  /** Color del indicador según porcentaje de ocupación. */
  function colorOcupacion(fecha: string): string {
    if (totalMesas === 0) return 'bg-line';
    const ratio = (porDia.get(fecha) ?? 0) / totalMesas;
    if (ratio > 0.85) return 'bg-red-500';
    if (ratio >= 0.5) return 'bg-amber-400';
    return 'bg-emerald-500';
  }

  // Próximos 14 días a partir de hoy
  const dias = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {dias.map((d) => {
        const iso = toISODate(d);
        const activo = iso === fechaSeleccionada;
        return (
          <button
            key={iso}
            type="button"
            onClick={() => onSelect(iso)}
            aria-pressed={activo}
            className={clsx(
              'flex min-w-[64px] flex-col items-center rounded-lg border px-3 py-2 transition-colors',
              activo
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-line bg-surface text-content-primary hover:border-brand-primary/50'
            )}
          >
            <span className={clsx('text-[10px] uppercase', activo ? 'text-white/80' : 'text-content-secondary')}>
              {new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(d)}
            </span>
            <span className="text-base font-bold">{d.getDate()}</span>
            {/* Indicador de ocupación */}
            <span
              className={clsx('mt-1 h-1.5 w-6 rounded-full', colorOcupacion(iso))}
              aria-label={`${porDia.get(iso) ?? 0} reservas`}
            />
          </button>
        );
      })}
    </div>
  );
}
