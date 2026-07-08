import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { modoDemo } from '@/lib/demo/mode';
import { demoEliminarCita, demoPatchCita } from '@/lib/demo/store';

/**
 * API de cita individual.
 * PATCH  → mover cita (drag-and-drop: fecha/hora/staff) o cambiar estado.
 * DELETE → soft delete.
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const HORA_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const patchSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  horaInicio: z.string().regex(HORA_REGEX).optional(),
  horaFin: z.string().regex(HORA_REGEX).optional(),
  staffId: z.string().uuid().optional(),
  estado: z.enum(['PENDIENTE', 'CONFIRMADA', 'CANCELADA', 'COMPLETADA']).optional(),
  notas: z.string().trim().max(500).optional(),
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
    if (!demoPatchCita(params.id, parsed.data)) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.cita.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 });
  }

  const { fecha, ...resto } = parsed.data;

  await prisma.cita.update({
    where: { id: params.id },
    data: {
      ...resto,
      ...(fecha ? { fecha: new Date(fecha + 'T00:00:00Z') } : {}),
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    if (!demoEliminarCita(params.id)) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.cita.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 });
  }

  await prisma.cita.update({
    where: { id: params.id },
    data: { deletedAt: new Date(), estado: 'CANCELADA' },
  });

  return NextResponse.json({ ok: true });
}
