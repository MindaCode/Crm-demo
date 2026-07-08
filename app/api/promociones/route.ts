import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { promocionSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearPromocion, demoEstimarDestinatarios, demoPromociones } from '@/lib/demo/store';
import type { Promocion } from '@/types';

/**
 * API de promociones de marketing.
 * GET  /api/promociones            → historial de campañas con total de envíos.
 * GET  /api/promociones?estimar=tags → contador de destinatarios estimados
 *      para un set de tags (usado en tiempo real por el formulario).
 * POST /api/promociones            → crea una campaña (STAFF+).
 */

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const estimar = request.nextUrl.searchParams.get('estimar');

  // Modo "estimación": cuenta destinatarios para los tags dados
  if (estimar !== null) {
    const nombres = estimar.split(',').filter(Boolean);

    if (await modoDemo()) {
      return NextResponse.json({ destinatarios: demoEstimarDestinatarios(nombres) });
    }

    const total = await prisma.cliente.count({
      where: {
        deletedAt: null,
        ...(nombres.length > 0
          ? { tags: { some: { tag: { nombre: { in: nombres } } } } }
          : {}),
      },
    });
    return NextResponse.json({ destinatarios: total });
  }

  if (await modoDemo()) return NextResponse.json(demoPromociones());

  const promociones = await prisma.promocion.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { envios: true } } },
  });

  const data: Promocion[] = promociones.map((p) => ({
    id: p.id,
    titulo: p.titulo,
    mensaje: p.mensaje,
    tipo: p.tipo,
    segmentoTags: p.segmentoTags,
    createdAt: p.createdAt.toISOString(),
    totalEnvios: p._count.envios,
  }));

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = promocionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    return NextResponse.json(demoCrearPromocion(parsed.data), { status: 201 });
  }

  const promocion = await prisma.promocion.create({ data: parsed.data });

  return NextResponse.json(
    {
      id: promocion.id,
      titulo: promocion.titulo,
      mensaje: promocion.mensaje,
      tipo: promocion.tipo,
      segmentoTags: promocion.segmentoTags,
      createdAt: promocion.createdAt.toISOString(),
      totalEnvios: 0,
    },
    { status: 201 }
  );
}
