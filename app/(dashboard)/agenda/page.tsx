'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Icon } from '@/components/layout/Icons';
import { AppointmentCalendar } from '@/components/agenda/AppointmentCalendar';
import { AppointmentForm } from '@/components/agenda/AppointmentForm';
import { useModules } from '@/hooks/useModules';
import { toISODate } from '@/lib/utils/formatters';
import type { Cita, User } from '@/types';

/**
 * Vista de Agenda Semanal (módulo servicios).
 * - Navegación por semanas + tabs por día.
 * - Calendario diario con columnas por staff y drag-and-drop.
 * Visible solo si el módulo "agenda" está activo.
 */

/** Lunes de la semana que contiene la fecha dada. */
function lunesDe(fecha: Date): Date {
  const d = new Date(fecha);
  const dia = d.getDay(); // 0 = domingo
  d.setDate(d.getDate() - ((dia + 6) % 7));
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function AgendaPage() {
  const { isActive } = useModules();
  const { toast } = useToast();

  const [inicioSemana, setInicioSemana] = useState(() => lunesDe(new Date()));
  const [diaSeleccionado, setDiaSeleccionado] = useState(toISODate(new Date()));
  const [citas, setCitas] = useState<Cita[]>([]);
  const [staff, setStaff] = useState<Pick<User, 'id' | 'nombre'>[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);

  // Días de la semana visible (lunes a domingo)
  const diasSemana = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(inicioSemana);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [inicioSemana]
  );

  /** Recarga las citas de la semana visible. */
  const recargar = useCallback(async () => {
    const res = await fetch(`/api/citas?desde=${toISODate(inicioSemana)}&dias=7`, {
      cache: 'no-store',
    });
    if (res.ok) setCitas(await res.json());
  }, [inicioSemana]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  // Staff para las columnas del calendario
  useEffect(() => {
    void fetch('/api/usuarios', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then(setStaff);
  }, []);

  /** Navega de semana y mantiene seleccionado el mismo día de semana. */
  function moverSemana(delta: number) {
    const nuevo = new Date(inicioSemana);
    nuevo.setDate(nuevo.getDate() + delta * 7);
    setInicioSemana(nuevo);
    setDiaSeleccionado(toISODate(nuevo));
  }

  /** Drag-and-drop: persiste el movimiento de la cita. */
  async function moverCita(citaId: string, staffId: string, horaInicio: string, horaFin: string) {
    const res = await fetch(`/api/citas/${citaId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId, horaInicio, horaFin }),
    });
    if (res.ok) {
      toast('Cita reprogramada', 'success');
    } else {
      toast('No se pudo mover la cita', 'error');
    }
    await recargar();
  }

  if (!isActive('agenda')) {
    return (
      <Card>
        <p className="text-sm text-content-secondary">
          El módulo de Agenda no está activo. Actívalo desde Configuración.
        </p>
      </Card>
    );
  }

  const citasDelDia = citas.filter((c) => c.fecha === diaSeleccionado);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-content-primary">Agenda</h1>
        <div className="flex gap-2">
          <Link href="/agenda/servicios">
            <Button variant="secondary">Catálogo de servicios</Button>
          </Link>
          <Button onClick={() => setModalAbierto(true)}>
            <Icon name="plus" className="h-4 w-4" />
            Nueva cita
          </Button>
        </div>
      </div>

      {/* Navegación semanal + tabs de días */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => moverSemana(-1)} aria-label="Semana anterior">
          <Icon name="chevron-left" className="h-4 w-4" />
        </Button>
        {diasSemana.map((d) => {
          const iso = toISODate(d);
          const activo = iso === diaSeleccionado;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setDiaSeleccionado(iso)}
              aria-pressed={activo}
              className={clsx(
                'flex min-w-[56px] flex-col items-center rounded-lg border px-2 py-1.5 text-xs transition-colors',
                activo
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-line bg-surface text-content-primary hover:border-brand-primary/50'
              )}
            >
              <span className={activo ? 'text-white/80' : 'text-content-secondary'}>
                {new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(d)}
              </span>
              <span className="font-bold">{d.getDate()}</span>
            </button>
          );
        })}
        <Button variant="ghost" size="sm" onClick={() => moverSemana(1)} aria-label="Semana siguiente">
          <Icon name="chevron-right" className="h-4 w-4" />
        </Button>
      </div>

      {/* Calendario del día con columnas por staff */}
      <Card>
        {staff.length === 0 ? (
          <p className="text-sm text-content-secondary">No hay staff registrado.</p>
        ) : (
          <AppointmentCalendar
            staff={staff}
            citas={citasDelDia}
            onMove={(id, s, hi, hf) => void moverCita(id, s, hi, hf)}
          />
        )}
      </Card>

      <Modal open={modalAbierto} onClose={() => setModalAbierto(false)} title="Nueva cita" size="lg">
        <AppointmentForm
          fechaInicial={diaSeleccionado}
          staff={staff}
          onCancel={() => setModalAbierto(false)}
          onSaved={() => {
            setModalAbierto(false);
            void recargar();
          }}
        />
      </Modal>
    </div>
  );
}
