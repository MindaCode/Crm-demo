import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { servicioSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoEliminarServicio, demoPatchServicio } from '@/lib/demo/store';

/**
 * API de servicio individual del catálogo.
 * PATCH  → actualización parcial (incluye toggle activo/inactivo).
 * DELETE → soft delete.
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = servicioSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    if (!demoPatchServicio(params.id, parsed.data)) {
      return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.servicioCatalogo.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
  }

  await prisma.servicioCatalogo.update({
    where: { id: params.id },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('ADMIN');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    if (!demoEliminarServicio(params.id)) {
      return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.servicioCatalogo.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Servicio no encontrado' }, { status: 404 });
  }

  await prisma.servicioCatalogo.update({
    where: { id: params.id },
    data: { deletedAt: new Date(), activo: false },
  });

  return NextResponse.json({ ok: true });
}
