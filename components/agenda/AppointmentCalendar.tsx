'use client';

import { DndContext, useDraggable, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import clsx from 'clsx';
import { colorPorHash } from '@/lib/utils/formatters';
import { horaAMinutos } from '@/lib/reservas/disponibilidad';
import type { Cita, User } from '@/types';

/**
 * Calendario diario con columnas por miembro del staff y
 * drag-and-drop (@dnd-kit/core) para mover citas de slot/staff.
 *
 * Geometría: jornada de 08:00 a 20:00 en slots de 30 min (40px por slot).
 * Cada bloque de cita se posiciona de forma absoluta según su hora y
 * su altura representa la duración del servicio.
 */

const HORA_INICIO_JORNADA = 8 * 60; // 08:00 en minutos
const HORA_FIN_JORNADA = 20 * 60;   // 20:00 en minutos
const SLOT_MIN = 30;
const SLOT_PX = 40;
const TOTAL_SLOTS = (HORA_FIN_JORNADA - HORA_INICIO_JORNADA) / SLOT_MIN;

/** Convierte minutos desde medianoche a "HH:mm". */
function minutosAHora(minutos: number): string {
  const h = String(Math.floor(minutos / 60)).padStart(2, '0');
  const m = String(minutos % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export interface AppointmentCalendarProps {
  staff: Pick<User, 'id' | 'nombre'>[];
  /** Citas del día visible. */
  citas: Cita[];
  /** Mueve una cita a otro staff/horario (drag-and-drop). */
  onMove: (citaId: string, staffId: string, horaInicio: string, horaFin: string) => void;
  onCitaClick?: (cita: Cita) => void;
}

/** Bloque arrastrable de una cita. */
function CitaBlock({ cita, onClick }: { cita: Cita; onClick?: (c: Cita) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: cita.id,
  });

  const inicio = horaAMinutos(cita.horaInicio);
  const fin = horaAMinutos(cita.horaFin);
  const top = ((inicio - HORA_INICIO_JORNADA) / SLOT_MIN) * SLOT_PX;
  const alto = Math.max(SLOT_PX - 2, ((fin - inicio) / SLOT_MIN) * SLOT_PX - 2);
  const color = colorPorHash(cita.servicioNombre);

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onClick?.(cita)}
      role="button"
      className={clsx(
        'absolute left-1 right-1 cursor-grab overflow-hidden rounded-md p-1.5 text-white shadow-sm',
        isDragging && 'z-30 opacity-80',
        cita.estado === 'CANCELADA' && 'opacity-40 line-through'
      )}
      style={{
        top,
        height: alto,
        backgroundColor: color,
        transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
      }}
    >
      <p className="truncate text-[11px] font-semibold">{cita.servicioNombre}</p>
      <p className="truncate text-[10px] opacity-90">
        {cita.horaInicio}–{cita.horaFin} · {cita.cliente.nombre}
      </p>
    </div>
  );
}

/** Celda droppable de un slot de 30 min para un staff. */
function SlotCell({ staffId, minutos }: { staffId: string; minutos: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${staffId}|${minutos}` });
  return (
    <div
      ref={setNodeRef}
      className={clsx(
        'border-b border-line/60',
        isOver && 'bg-brand-primary/10'
      )}
      style={{ height: SLOT_PX }}
    />
  );
}

export function AppointmentCalendar({ staff, citas, onMove, onCitaClick }: AppointmentCalendarProps) {
  /** Al soltar: calcula el nuevo slot/staff y conserva la duración. */
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;

    const cita = citas.find((c) => c.id === active.id);
    if (!cita) return;

    const [staffId, minutosStr] = String(over.id).split('|');
    const nuevoInicio = Number(minutosStr);
    if (!staffId || Number.isNaN(nuevoInicio)) return;

    const duracion = horaAMinutos(cita.horaFin) - horaAMinutos(cita.horaInicio);
    const nuevoFin = Math.min(nuevoInicio + duracion, HORA_FIN_JORNADA);

    onMove(cita.id, staffId, minutosAHora(nuevoInicio), minutosAHora(nuevoFin));
  }

  const slots = Array.from({ length: TOTAL_SLOTS }, (_, i) => HORA_INICIO_JORNADA + i * SLOT_MIN);

  return (
    <DndContext onDragEnd={onDragEnd}>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[640px]"
          style={{ gridTemplateColumns: `64px repeat(${staff.length}, minmax(160px, 1fr))` }}
        >
          {/* Cabecera: nombres del staff */}
          <div />
          {staff.map((s) => (
            <div
              key={s.id}
              className="border-b border-line px-2 py-2 text-center text-xs font-semibold text-content-primary"
            >
              {s.nombre}
            </div>
          ))}

          {/* Columna de horas */}
          <div>
            {slots.map((m) => (
              <div
                key={m}
                className="pr-2 text-right text-[10px] text-content-secondary"
                style={{ height: SLOT_PX }}
              >
                {m % 60 === 0 ? minutosAHora(m) : ''}
              </div>
            ))}
          </div>

          {/* Columnas por staff: slots droppables + citas absolutas */}
          {staff.map((s) => {
            const citasStaff = citas.filter((c) => c.staffId === s.id && c.estado !== 'CANCELADA');
            return (
              <div key={s.id} className="relative border-l border-line/60">
                {slots.map((m) => (
                  <SlotCell key={m} staffId={s.id} minutos={m} />
                ))}
                {citasStaff.map((cita) => (
                  <CitaBlock key={cita.id} cita={cita} onClick={onCitaClick} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </DndContext>
  );
}
