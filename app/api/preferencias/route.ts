import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { preferenciaSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoUpsertPreferencia } from '@/lib/demo/store';

/**
 * API de preferencias gastronómicas (módulo restaurante).
 * PUT /api/preferencias → upsert de las preferencias de un cliente.
 */

export async function PUT(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = preferenciaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { clienteId, ...datos } = parsed.data;

  if (await modoDemo()) {
    const preferencia = demoUpsertPreferencia(parsed.data);
    if (!preferencia) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json(preferencia);
  }

  const cliente = await prisma.cliente.findUnique({
    where: { id: clienteId, deletedAt: null },
    select: { id: true },
  });
  if (!cliente) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  const preferencia = await prisma.preferenciaRestaurante.upsert({
    where: { clienteId },
    create: { clienteId, ...datos },
    update: datos,
  });

  return NextResponse.json({
    id: preferencia.id,
    clienteId: preferencia.clienteId,
    platosFavoritos: preferencia.platosFavoritos as string[],
    bebidasFavoritas: preferencia.bebidasFavoritas as string[],
    alergenos: preferencia.alergenos,
    restriccionesDieteticas: preferencia.restriccionesDieteticas,
  });
}
