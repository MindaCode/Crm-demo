import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { clientePatchSchema } from '@/lib/utils/validators';
import { CLIENTE_LIST_INCLUDE, mapCliente } from '@/lib/clientes/mapper';
import { modoDemo } from '@/lib/demo/mode';
import { demoActualizarCliente, demoEliminarCliente, demoObtenerCliente } from '@/lib/demo/store';
import type { ClienteDetalle } from '@/types';

/**
 * API de cliente individual.
 * GET    /api/clientes/[id] → cliente completo con relaciones.
 * PATCH  /api/clientes/[id] → actualización parcial (STAFF+).
 * DELETE /api/clientes/[id] → soft delete (ADMIN).
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    const detalle = demoObtenerCliente(params.id);
    if (!detalle) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json(detalle);
  }

  const cliente = await prisma.cliente.findUnique({
    where: { id: params.id, deletedAt: null },
    include: {
      ...CLIENTE_LIST_INCLUDE,
      notas: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { autor: { select: { id: true, nombre: true } } },
      },
      canjes: { orderBy: { fecha: 'desc' }, take: 20 },
      preferencia: true,
    },
  });

  if (!cliente) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  const detalle: ClienteDetalle = {
    ...mapCliente(cliente),
    notas: cliente.notas.map((n) => ({
      id: n.id,
      clienteId: n.clienteId,
      contenido: n.contenido,
      createdAt: n.createdAt.toISOString(),
      autor: n.autor,
    })),
    canjes: cliente.canjes.map((c) => ({
      id: c.id,
      clienteId: c.clienteId,
      puntosCanjeados: c.puntosCanjeados,
      fecha: c.fecha.toISOString(),
      descripcion: c.descripcion,
    })),
    preferencia: cliente.preferencia
      ? {
          id: cliente.preferencia.id,
          clienteId: cliente.preferencia.clienteId,
          platosFavoritos: cliente.preferencia.platosFavoritos as string[],
          bebidasFavoritas: cliente.preferencia.bebidasFavoritas as string[],
          alergenos: cliente.preferencia.alergenos,
          restriccionesDieteticas: cliente.preferencia.restriccionesDieteticas,
        }
      : null,
  };

  return NextResponse.json(detalle);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = clientePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    const actualizado = demoActualizarCliente(params.id, parsed.data);
    if (!actualizado) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json(actualizado);
  }

  const existe = await prisma.cliente.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  const { tagIds, fechaNacimiento, metadata, ...datos } = parsed.data;

  const actualizado = await prisma.cliente.update({
    where: { id: params.id },
    data: {
      ...datos,
      // Zod valida la forma; Prisma requiere su tipo JSON de entrada
      ...(metadata !== undefined ? { metadata: metadata as Prisma.InputJsonValue } : {}),
      ...(fechaNacimiento !== undefined
        ? { fechaNacimiento: fechaNacimiento ? new Date(fechaNacimiento + 'T00:00:00Z') : null }
        : {}),
      // Si llegan tagIds, se reemplaza el set completo de tags
      ...(tagIds !== undefined
        ? {
            tags: {
              deleteMany: {},
              create: tagIds.map((tagId) => ({ tagId })),
            },
          }
        : {}),
    },
    include: CLIENTE_LIST_INCLUDE,
  });

  return NextResponse.json(mapCliente(actualizado));
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('ADMIN');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    if (!demoEliminarCliente(params.id)) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  const existe = await prisma.cliente.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  // Soft delete: el cliente desaparece de listas y analytics
  await prisma.cliente.update({
    where: { id: params.id },
    data: { deletedAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
