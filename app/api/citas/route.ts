import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { citaSchema } from '@/lib/utils/validators';
import { toISODate } from '@/lib/utils/formatters';
import { modoDemo } from '@/lib/demo/mode';
import { demoCitasCliente, demoCitasRango, demoCrearCita } from '@/lib/demo/store';
import type { Cita } from '@/types';

/**
 * API de citas (módulo agenda/servicios).
 * GET  /api/citas?desde=YYYY-MM-DD&dias=7 → citas del rango con cliente y staff.
 * GET  /api/citas?clienteId=uuid          → historial de servicios de un cliente.
 * POST /api/citas → crea cita validando solapamiento por staff.
 */

const INCLUDE_CITA = {
  cliente: { select: { id: true, nombre: true } },
  staff: { select: { id: true, nombre: true } },
} satisfies Prisma.CitaInclude;

type CitaConRelaciones = Prisma.CitaGetPayload<{ include: typeof INCLUDE_CITA }>;

/** Mapper de cita Prisma → dominio serializable. */
function mapCita(c: CitaConRelaciones): Cita {
  return {
    id: c.id,
    clienteId: c.clienteId,
    cliente: c.cliente,
    staffId: c.staffId,
    staff: c.staff,
    fecha: toISODate(c.fecha),
    horaInicio: c.horaInicio,
    horaFin: c.horaFin,
    servicioId: c.servicioId,
    servicioNombre: c.servicioNombre,
    estado: c.estado,
    precio: Number(c.precio),
    notas: c.notas,
  };
}

/** ¿Se solapan dos rangos horarios "HH:mm"? */
function seSolapan(inicioA: string, finA: string, inicioB: string, finB: string): boolean {
  return inicioA < finB && inicioB < finA;
}

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const sp = request.nextUrl.searchParams;
  const clienteId = sp.get('clienteId');

  // Historial de servicios de un cliente (panel del perfil)
  if (clienteId) {
    if (await modoDemo()) return NextResponse.json(demoCitasCliente(clienteId));

    const citas = await prisma.cita.findMany({
      where: { clienteId, deletedAt: null },
      orderBy: [{ fecha: 'desc' }, { horaInicio: 'desc' }],
      take: 30,
      include: INCLUDE_CITA,
    });
    return NextResponse.json(citas.map(mapCita));
  }

  const desde = sp.get('desde') ?? toISODate(new Date());
  const dias = Math.min(31, Math.max(1, Number(sp.get('dias') ?? 7)));

  if (await modoDemo()) return NextResponse.json(demoCitasRango(desde, dias));

  const inicio = new Date(desde + 'T00:00:00Z');
  const fin = new Date(inicio);
  fin.setUTCDate(fin.getUTCDate() + dias);

  const citas = await prisma.cita.findMany({
    where: { fecha: { gte: inicio, lt: fin }, deletedAt: null },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
    include: INCLUDE_CITA,
  });

  return NextResponse.json(citas.map(mapCita));
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = citaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const datos = parsed.data;

  if (await modoDemo()) {
    const resultado = demoCrearCita(datos);
    if (resultado === 'SOLAPE') {
      return NextResponse.json({ error: 'El staff ya tiene una cita en ese horario' }, { status: 409 });
    }
    return NextResponse.json(resultado, { status: 201 });
  }

  // Valida solapamiento con otras citas activas del mismo staff
  const citasDelDia = await prisma.cita.findMany({
    where: {
      staffId: datos.staffId,
      fecha: new Date(datos.fecha + 'T00:00:00Z'),
      deletedAt: null,
      estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
    },
    select: { horaInicio: true, horaFin: true },
  });
  const conflicto = citasDelDia.some((c) =>
    seSolapan(datos.horaInicio, datos.horaFin, c.horaInicio, c.horaFin)
  );
  if (conflicto) {
    return NextResponse.json(
      { error: 'El staff ya tiene una cita en ese horario' },
      { status: 409 }
    );
  }

  const cita = await prisma.cita.create({
    data: {
      clienteId: datos.clienteId,
      staffId: datos.staffId,
      fecha: new Date(datos.fecha + 'T00:00:00Z'),
      horaInicio: datos.horaInicio,
      horaFin: datos.horaFin,
      servicioId: datos.servicioId ?? null,
      servicioNombre: datos.servicioNombre,
      precio: datos.precio,
      notas: datos.notas,
      estado: 'CONFIRMADA',
    },
    include: INCLUDE_CITA,
  });

  return NextResponse.json(mapCita(cita), { status: 201 });
}
