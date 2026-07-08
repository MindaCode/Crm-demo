import { prisma } from '@/lib/prisma/client';

/**
 * Lógica de disponibilidad de mesas (módulo restaurante).
 *
 * DECISIÓN ARQUITECTURAL: una reserva "ocupa" la mesa durante una
 * ventana de 120 minutos. Una mesa está ocupada para (fecha, hora) si
 * existe una reserva activa (no cancelada ni eliminada) en esa fecha
 * cuya hora dista menos de 120 min de la solicitada.
 */

/** Duración estándar de ocupación de una mesa, en minutos. */
export const VENTANA_RESERVA_MIN = 120;

/** Convierte "HH:mm" a minutos desde medianoche. */
export function horaAMinutos(hora: string): number {
  const [h = 0, m = 0] = hora.split(':').map(Number);
  return h * 60 + m;
}

/**
 * IDs de mesas ocupadas para una fecha y hora dadas.
 * @param fecha     Fecha ISO (YYYY-MM-DD).
 * @param hora      Hora "HH:mm".
 * @param excluirReservaId Reserva a excluir (al editar una existente).
 */
export async function mesasOcupadas(
  fecha: string,
  hora: string,
  excluirReservaId?: string
): Promise<Set<string>> {
  const reservas = await prisma.reserva.findMany({
    where: {
      fecha: new Date(fecha + 'T00:00:00Z'),
      deletedAt: null,
      estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
      mesaId: { not: null },
      ...(excluirReservaId ? { id: { not: excluirReservaId } } : {}),
    },
    select: { mesaId: true, hora: true },
  });

  const minutosSolicitados = horaAMinutos(hora);
  const ocupadas = new Set<string>();

  for (const r of reservas) {
    if (r.mesaId && Math.abs(horaAMinutos(r.hora) - minutosSolicitados) < VENTANA_RESERVA_MIN) {
      ocupadas.add(r.mesaId);
    }
  }
  return ocupadas;
}
