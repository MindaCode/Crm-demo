'use client';

import { useEffect } from 'react';
import clsx from 'clsx';
import { createClient } from '@/lib/supabase/client';
import type { Mesa, Reserva, ZonaMesa } from '@/types';

/**
 * Grid de mesas con estado en tiempo real.
 * - Libre (verde) / Reservada (ámbar) / Ocupada-fuera de servicio (rojo).
 * - Suscripción a Supabase Realtime sobre `reservas` y `mesas`:
 *   cualquier cambio de otro usuario dispara onRealtimeChange para
 *   refrescar los datos sin recargar la página.
 */
export interface TableMapProps {
  mesas: Mesa[];
  /** Reservas activas del día seleccionado. */
  reservas: Reserva[];
  /** Callback al hacer clic en una mesa libre (preselección en el form). */
  onMesaClick?: (mesa: Mesa) => void;
  /** Invocado cuando Realtime notifica cambios externos. */
  onRealtimeChange: () => void;
}

const ETIQUETA_ZONA: Record<ZonaMesa, string> = {
  INTERIOR: 'Interior',
  TERRAZA: 'Terraza',
  BARRA: 'Barra',
};

export function TableMap({ mesas, reservas, onMesaClick, onRealtimeChange }: TableMapProps) {
  // Suscripción Realtime: INSERT/UPDATE/DELETE en reservas y mesas
  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel('mapa-mesas')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservas' }, onRealtimeChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mesas' }, onRealtimeChange)
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [onRealtimeChange]);

  /** Reserva activa asociada a una mesa (si existe). */
  function reservaDeMesa(mesaId: string): Reserva | undefined {
    return reservas.find(
      (r) => r.mesaId === mesaId && (r.estado === 'PENDIENTE' || r.estado === 'CONFIRMADA')
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {mesas.length === 0 && (
        <p className="col-span-full text-sm text-content-secondary">
          No hay mesas registradas. Créalas desde la API o el seed inicial.
        </p>
      )}
      {mesas.map((mesa) => {
        const reserva = reservaDeMesa(mesa.id);
        // Prioridad de estado: fuera de servicio > reservada > libre
        const estado = !mesa.disponible ? 'ocupada' : reserva ? 'reservada' : 'libre';

        return (
          <button
            key={mesa.id}
            type="button"
            disabled={estado !== 'libre' || !onMesaClick}
            onClick={() => onMesaClick?.(mesa)}
            className={clsx(
              'rounded-xl border-2 p-3 text-left transition-colors',
              estado === 'libre' &&
                'border-emerald-400 bg-emerald-50 hover:border-emerald-600 dark:bg-emerald-950/30',
              estado === 'reservada' && 'border-amber-400 bg-amber-50 dark:bg-amber-950/30',
              estado === 'ocupada' && 'border-red-400 bg-red-50 dark:bg-red-950/30',
              (estado !== 'libre' || !onMesaClick) && 'cursor-default'
            )}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold text-content-primary">Mesa {mesa.numero}</span>
              <span className="text-[11px] text-content-secondary">
                {mesa.capacidad} pers.
              </span>
            </div>
            <p className="text-[11px] text-content-secondary">{ETIQUETA_ZONA[mesa.zona]}</p>
            <p
              className={clsx(
                'mt-1 text-xs font-semibold',
                estado === 'libre' && 'text-emerald-600',
                estado === 'reservada' && 'text-amber-600',
                estado === 'ocupada' && 'text-red-600'
              )}
            >
              {estado === 'libre' ? 'Libre' : estado === 'reservada' ? 'Reservada' : 'Fuera de servicio'}
            </p>
            {/* Cliente asignado si hay reserva */}
            {reserva && (
              <p className="mt-0.5 truncate text-xs text-content-primary">
                {reserva.hora} · {reserva.cliente.nombre}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
