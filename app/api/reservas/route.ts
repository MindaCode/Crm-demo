import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { reservaSchema } from '@/lib/utils/validators';
import { mesasOcupadas } from '@/lib/reservas/disponibilidad';
import { toISODate } from '@/lib/utils/formatters';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearReserva, demoReservasDelDia, demoResumenReservas } from '@/lib/demo/store';
import type { Reserva } from '@/types';

/**
 * API de reservas (módulo restaurante).
 * GET  /api/reservas?fecha=YYYY-MM-DD → reservas del día con cliente y mesa.
 * GET  /api/reservas?resumen=YYYY-MM-DD&dias=N → ocupación por día
 *      (para los indicadores verde/amarillo/rojo del selector de fecha).
 * POST /api/reservas → crea reserva validando disponibilidad de mesa.
 */

const INCLUDE_RESERVA = {
  cliente: { select: { id: true, nombre: true, telefono: true } },
  mesa: true,
} satisfies Prisma.ReservaInclude;

type ReservaConRelaciones = Prisma.ReservaGetPayload<{ include: typeof INCLUDE_RESERVA }>;

/** Mapper de reserva Prisma → dominio serializable. */
function mapReserva(r: ReservaConRelaciones): Reserva {
  return {
    id: r.id,
    clienteId: r.clienteId,
    cliente: r.cliente,
    fecha: toISODate(r.fecha),
    hora: r.hora,
    numPersonas: r.numPersonas,
    mesaId: r.mesaId,
    mesa: r.mesa,
    estado: r.estado,
    notasEspeciales: r.notasEspeciales,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const sp = request.nextUrl.searchParams;
  const resumen = sp.get('resumen');

  // Modo resumen: ocupación de los próximos N días para el selector
  if (resumen) {
    const dias = Math.min(31, Math.max(1, Number(sp.get('dias') ?? 14)));

    if (await modoDemo()) return NextResponse.json(demoResumenReservas(resumen, dias));

    const desde = new Date(resumen + 'T00:00:00Z');
    const hasta = new Date(desde);
    hasta.setUTCDate(hasta.getUTCDate() + dias);

    const [totalMesas, porDia] = await Promise.all([
      prisma.mesa.count({ where: { disponible: true } }),
      prisma.reserva.groupBy({
        by: ['fecha'],
        where: {
          fecha: { gte: desde, lt: hasta },
          deletedAt: null,
          estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
        },
        _count: { id: true },
      }),
    ]);

    return NextResponse.json({
      totalMesas,
      dias: porDia.map((d) => ({ fecha: toISODate(d.fecha), reservas: d._count.id })),
    });
  }

  const fecha = sp.get('fecha') ?? toISODate(new Date());

  if (await modoDemo()) return NextResponse.json(demoReservasDelDia(fecha));

  const reservas = await prisma.reserva.findMany({
    where: { fecha: new Date(fecha + 'T00:00:00Z'), deletedAt: null },
    orderBy: { hora: 'asc' },
    include: INCLUDE_RESERVA,
  });

  return NextResponse.json(reservas.map(mapReserva));
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = reservaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { clienteId, fecha, hora, numPersonas, mesaId, notasEspeciales } = parsed.data;

  if (await modoDemo()) {
    const resultado = demoCrearReserva({ clienteId, fecha, hora, numPersonas, mesaId, notasEspeciales });
    if (resultado === 'MESA_OCUPADA') {
      return NextResponse.json({ error: 'La mesa ya está reservada en ese horario' }, { status: 409 });
    }
    if (resultado === 'SIN_CLIENTE') {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }
    return NextResponse.json(resultado, { status: 201 });
  }

  // Valida que la mesa siga libre en ese rango (concurrencia entre staff)
  if (mesaId) {
    const ocupadas = await mesasOcupadas(fecha, hora);
    if (ocupadas.has(mesaId)) {
      return NextResponse.json(
        { error: 'La mesa ya está reservada en ese horario' },
        { status: 409 }
      );
    }
  }

  const reserva = await prisma.reserva.create({
    data: {
      clienteId,
      fecha: new Date(fecha + 'T00:00:00Z'),
      hora,
      numPersonas,
      mesaId: mesaId ?? null,
      notasEspeciales,
      estado: 'CONFIRMADA',
    },
    include: INCLUDE_RESERVA,
  });

  // Supabase Realtime propaga el INSERT a los demás usuarios conectados
  return NextResponse.json(mapReserva(reserva), { status: 201 });
}
