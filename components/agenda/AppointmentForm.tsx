'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { ClienteSearch } from '@/components/clientes/ClienteSearch';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatMoney } from '@/lib/utils/formatters';
import { horaAMinutos } from '@/lib/reservas/disponibilidad';
import type { Cliente, ServicioCatalogo, User } from '@/types';

/**
 * Formulario de nueva cita (modal de la agenda).
 * - Búsqueda/creación rápida de cliente.
 * - El servicio elegido precarga duración y precio; la hora de fin
 *   se calcula automáticamente y bloquea el slot correspondiente.
 */
export interface AppointmentFormProps {
  fechaInicial: string;
  staff: Pick<User, 'id' | 'nombre'>[];
  onSaved: () => void;
  onCancel: () => void;
}

/** Convierte minutos desde medianoche a "HH:mm". */
function minutosAHora(minutos: number): string {
  const h = String(Math.floor(minutos / 60)).padStart(2, '0');
  const m = String(minutos % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function AppointmentForm({ fechaInicial, staff, onSaved, onCancel }: AppointmentFormProps) {
  const { config } = useTenantConfig();
  const { toast } = useToast();

  const [cliente, setCliente] = useState<Pick<Cliente, 'id' | 'nombre'> | null>(null);
  const [servicios, setServicios] = useState<ServicioCatalogo[]>([]);
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [staffId, setStaffId] = useState<string | null>(staff[0]?.id ?? null);
  const [fecha, setFecha] = useState(fechaInicial);
  const [horaInicio, setHoraInicio] = useState('10:00');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Catálogo de servicios activos
  useEffect(() => {
    void fetch('/api/servicios', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((body: ServicioCatalogo[]) => setServicios(body.filter((s) => s.activo)));
  }, []);

  const servicio = servicios.find((s) => s.id === servicioId) ?? null;

  // Hora de fin derivada de la duración del servicio (bloquea el slot)
  const horaFin = useMemo(() => {
    if (!servicio) return horaInicio;
    return minutosAHora(horaAMinutos(horaInicio) + servicio.duracionMinutos);
  }, [servicio, horaInicio]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cliente || !servicio || !staffId) {
      toast('Completa cliente, servicio y staff', 'error');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteId: cliente.id,
          staffId,
          fecha,
          horaInicio,
          horaFin,
          servicioId: servicio.id,
          servicioNombre: servicio.nombre,
          precio: servicio.precioBase,
          notas: notas || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al agendar');
      toast('Cita agendada', 'success');
      onSaved();
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al agendar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <ClienteSearch seleccionado={cliente} onSelect={setCliente} />

      <Select
        label="Servicio *"
        value={servicioId}
        onChange={setServicioId}
        options={servicios.map((s) => ({
          value: s.id,
          label: s.nombre,
          hint: `${s.duracionMinutos} min · ${formatMoney(s.precioBase, config.currency)}`,
        }))}
        placeholder={servicios.length === 0 ? 'No hay servicios activos' : 'Seleccionar servicio...'}
      />

      <Select
        label="Staff asignado *"
        value={staffId}
        onChange={setStaffId}
        options={staff.map((s) => ({ value: s.id, label: s.nombre }))}
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Input label="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <Input
          label="Hora de inicio"
          type="time"
          value={horaInicio}
          onChange={(e) => setHoraInicio(e.target.value)}
        />
        <Input label="Hora de fin (auto)" type="time" value={horaFin} readOnly disabled />
      </div>

      {servicio && (
        <p className="text-xs text-content-secondary">
          {servicio.nombre} · {servicio.duracionMinutos} min ·{' '}
          <strong className="text-brand-primary">
            {formatMoney(servicio.precioBase, config.currency)}
          </strong>
        </p>
      )}

      <Textarea label="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={guardando}>
          Agendar cita
        </Button>
      </div>
    </form>
  );
}
