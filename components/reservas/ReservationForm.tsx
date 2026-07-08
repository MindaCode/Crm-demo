'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { ClienteSearch } from '@/components/clientes/ClienteSearch';
import { reservaSchema } from '@/lib/utils/validators';
import type { Cliente, Mesa, ZonaMesa } from '@/types';

/**
 * Formulario de nueva reserva.
 * - Búsqueda/creación rápida de cliente (ClienteSearch).
 * - Las mesas disponibles se recalculan al cambiar fecha/hora
 *   (la API excluye mesas ocupadas en la ventana de 120 min).
 */
export interface ReservationFormProps {
  fechaInicial: string;
  /** Mesa preseleccionada al hacer clic en el grid. */
  mesaInicial?: Mesa | null;
  onSaved: () => void;
  onCancel: () => void;
}

interface MesaConDisponibilidad extends Mesa {
  libre: boolean;
}

const ETIQUETA_ZONA: Record<ZonaMesa, string> = {
  INTERIOR: 'Interior',
  TERRAZA: 'Terraza',
  BARRA: 'Barra',
};

export function ReservationForm({ fechaInicial, mesaInicial, onSaved, onCancel }: ReservationFormProps) {
  const { toast } = useToast();
  const [cliente, setCliente] = useState<Pick<Cliente, 'id' | 'nombre'> | null>(null);
  const [fecha, setFecha] = useState(fechaInicial);
  const [hora, setHora] = useState('20:00');
  const [numPersonas, setNumPersonas] = useState('2');
  const [mesaId, setMesaId] = useState<string | null>(mesaInicial?.id ?? null);
  const [notas, setNotas] = useState('');
  const [mesas, setMesas] = useState<MesaConDisponibilidad[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Recalcula disponibilidad de mesas al cambiar fecha u hora
  useEffect(() => {
    let cancelado = false;
    void fetch(`/api/mesas?fecha=${fecha}&hora=${hora}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((body: MesaConDisponibilidad[]) => {
        if (cancelado) return;
        setMesas(body);
        // Deselecciona la mesa si dejó de estar libre en el nuevo slot
        if (mesaId && !body.find((m) => m.id === mesaId)?.libre) {
          setMesaId(null);
        }
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mesaId solo se valida, no dispara recarga
  }, [fecha, hora]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cliente) {
      toast('Selecciona o crea un cliente', 'error');
      return;
    }

    const parsed = reservaSchema.safeParse({
      clienteId: cliente.id,
      fecha,
      hora,
      numPersonas: Number(numPersonas),
      mesaId,
      notasEspeciales: notas || undefined,
    });
    if (!parsed.success) {
      toast(Object.values(parsed.error.flatten().fieldErrors)[0]?.[0] ?? 'Datos inválidos', 'error');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al crear la reserva');
      toast('Reserva confirmada', 'success');
      onSaved();
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al crear la reserva', 'error');
    } finally {
      setGuardando(false);
    }
  }

  const opcionesMesa = mesas
    .filter((m) => m.libre)
    .map((m) => ({
      value: m.id,
      label: `Mesa ${m.numero} · ${ETIQUETA_ZONA[m.zona]}`,
      hint: `${m.capacidad} pers.`,
    }));

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <ClienteSearch seleccionado={cliente} onSelect={setCliente} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Input label="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <Input label="Hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        <Input
          label="Personas"
          type="number"
          min="1"
          max="50"
          value={numPersonas}
          onChange={(e) => setNumPersonas(e.target.value)}
        />
      </div>

      <Select
        label="Mesa (solo disponibles para ese horario)"
        value={mesaId}
        onChange={setMesaId}
        options={opcionesMesa}
        placeholder={opcionesMesa.length === 0 ? 'Sin mesas libres en ese horario' : 'Seleccionar mesa...'}
      />

      <Textarea
        label="Notas especiales"
        value={notas}
        onChange={(e) => setNotas(e.target.value)}
        placeholder="Cumpleaños, silla para bebé, alergias..."
      />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={guardando}>
          Confirmar reserva
        </Button>
      </div>
    </form>
  );
}
