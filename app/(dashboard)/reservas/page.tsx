'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/layout/Icons';
import { ReservationCalendar } from '@/components/reservas/ReservationCalendar';
import { TableMap } from '@/components/reservas/TableMap';
import { ReservationForm } from '@/components/reservas/ReservationForm';
import { useModules } from '@/hooks/useModules';
import { formatDate, toISODate } from '@/lib/utils/formatters';
import type { EstadoReserva, Mesa, Reserva } from '@/types';

/**
 * Vista de Reservas del Día (módulo restaurante).
 * - Selector de fecha con indicadores de ocupación.
 * - Grid de mesas en tiempo real (Supabase Realtime).
 * - Lista de reservas del día con acciones de estado.
 * Visible solo si el módulo "reservas" está activo en TenantConfig.
 */
export default function ReservasPage() {
  const { isActive } = useModules();
  const { toast } = useToast();

  const [fecha, setFecha] = useState(toISODate(new Date()));
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [mesaPreseleccionada, setMesaPreseleccionada] = useState<Mesa | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  /** Recarga reservas del día y catálogo de mesas. */
  const recargar = useCallback(async () => {
    const [resReservas, resMesas] = await Promise.all([
      fetch(`/api/reservas?fecha=${fecha}`, { cache: 'no-store' }),
      fetch('/api/mesas', { cache: 'no-store' }),
    ]);
    if (resReservas.ok) setReservas(await resReservas.json());
    if (resMesas.ok) setMesas(await resMesas.json());
  }, [fecha]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  /** Cambia el estado de una reserva (confirmar/cancelar/completar). */
  async function cambiarEstado(reserva: Reserva, estado: EstadoReserva) {
    const res = await fetch(`/api/reservas/${reserva.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    if (res.ok) {
      toast(`Reserva ${estado.toLowerCase()}`, 'success');
      await recargar();
      setRefreshKey((k) => k + 1);
    } else {
      toast('No se pudo actualizar la reserva', 'error');
    }
  }

  if (!isActive('reservas')) {
    return (
      <Card>
        <p className="text-sm text-content-secondary">
          El módulo de Reservas no está activo. Actívalo desde Configuración.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-content-primary">
          Reservas · {formatDate(fecha + 'T00:00:00')}
        </h1>
        <Button
          onClick={() => {
            setMesaPreseleccionada(null);
            setModalAbierto(true);
          }}
        >
          <Icon name="plus" className="h-4 w-4" />
          Nueva reserva
        </Button>
      </div>

      {/* Selector de fecha con ocupación */}
      <ReservationCalendar fechaSeleccionada={fecha} onSelect={setFecha} refreshKey={refreshKey} />

      {/* Grid de mesas en tiempo real */}
      <Card title="Mapa de mesas">
        <TableMap
          mesas={mesas}
          reservas={reservas}
          onRealtimeChange={() => void recargar()}
          onMesaClick={(mesa) => {
            setMesaPreseleccionada(mesa);
            setModalAbierto(true);
          }}
        />
      </Card>

      {/* Lista de reservas del día */}
      <Card title={`Reservas del día (${reservas.length})`}>
        <ul className="divide-y divide-line">
          {reservas.length === 0 && (
            <li className="py-3 text-sm text-content-secondary">Sin reservas para esta fecha.</li>
          )}
          {reservas.map((reserva) => (
            <li key={reserva.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="text-sm font-medium text-content-primary">
                  {reserva.hora} · {reserva.cliente.nombre} · {reserva.numPersonas} pers.
                  {reserva.mesa && (
                    <span className="ml-1 text-content-secondary">(Mesa {reserva.mesa.numero})</span>
                  )}
                </p>
                {reserva.notasEspeciales && (
                  <p className="text-xs text-content-secondary">{reserva.notasEspeciales}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={
                    reserva.estado === 'CONFIRMADA'
                      ? 'text-xs font-semibold text-emerald-600'
                      : reserva.estado === 'CANCELADA'
                        ? 'text-xs font-semibold text-red-600'
                        : reserva.estado === 'COMPLETADA'
                          ? 'text-xs font-semibold text-content-secondary'
                          : 'text-xs font-semibold text-amber-600'
                  }
                >
                  {reserva.estado}
                </span>
                {(reserva.estado === 'PENDIENTE' || reserva.estado === 'CONFIRMADA') && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => cambiarEstado(reserva, 'COMPLETADA')}
                    >
                      Completar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => cambiarEstado(reserva, 'CANCELADA')}
                    >
                      Cancelar
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Modal de nueva reserva */}
      <Modal
        open={modalAbierto}
        onClose={() => setModalAbierto(false)}
        title="Nueva reserva"
        size="lg"
      >
        <ReservationForm
          fechaInicial={fecha}
          mesaInicial={mesaPreseleccionada}
          onCancel={() => setModalAbierto(false)}
          onSaved={() => {
            setModalAbierto(false);
            setRefreshKey((k) => k + 1);
            void recargar();
          }}
        />
      </Modal>
    </div>
  );
}
