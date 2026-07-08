import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { modoDemo } from '@/lib/demo/mode';
import { demoEliminarReserva, demoPatchReserva } from '@/lib/demo/store';

/**
 * API de reserva individual.
 * PATCH  → cambia estado (confirmar/cancelar/completar) o datos.
 * DELETE → soft delete.
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const patchSchema = z.object({
  estado: z.enum(['PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA']).optional(),
  numPersonas: z.coerce.number().int().min(1).max(50).optional(),
  notasEspeciales: z.string().trim().max(500).optional(),
  mesaId: z.string().uuid().nullable().optional(),
});

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    const estadoNuevo = demoPatchReserva(params.id, parsed.data);
    if (!estadoNuevo) return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 });
    return NextResponse.json({ ok: true, estado: estadoNuevo });
  }

  const existe = await prisma.reserva.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 });
  }

  const reserva = await prisma.reserva.update({
    where: { id: params.id },
    data: parsed.data,
    include: {
      cliente: { select: { id: true, nombre: true, telefono: true } },
      mesa: true,
    },
  });

  return NextResponse.json({ ok: true, estado: reserva.estado });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    if (!demoEliminarReserva(params.id)) {
      return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.reserva.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Reserva no encontrada' }, { status: 404 });
  }

  await prisma.reserva.update({
    where: { id: params.id },
    data: { deletedAt: new Date(), estado: 'CANCELADA' },
  });

  return NextResponse.json({ ok: true });
}
