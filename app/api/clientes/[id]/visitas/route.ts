import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { visitaSchema } from '@/lib/utils/validators';
import { acumularPuntos } from '@/lib/fidelizacion/puntos';
import { modoDemo } from '@/lib/demo/mode';
import { demoListarVisitas, demoRegistrarVisita } from '@/lib/demo/store';
import type { Paginated, Visita } from '@/types';

/**
 * API de historial de visitas de un cliente.
 * GET  → paginado descendente (infinite scroll del timeline).
 * POST → registra visita/compra/servicio; si monto > 0 dispara
 *        automáticamente la acumulación de puntos de fidelización.
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') ?? 1));
  const limit = Math.min(50, Math.max(1, Number(sp.get('limit') ?? 10)));

  if (await modoDemo()) {
    return NextResponse.json(demoListarVisitas(params.id, page, limit));
  }

  const where = { clienteId: params.id, deletedAt: null };

  const [total, filas] = await Promise.all([
    prisma.visita.count({ where }),
    prisma.visita.findMany({
      where,
      orderBy: { fecha: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const respuesta: Paginated<Visita> = {
    data: filas.map((v) => ({
      id: v.id,
      clienteId: v.clienteId,
      fecha: v.fecha.toISOString(),
      monto: Number(v.monto),
      notas: v.notas,
      tipo: v.tipo,
    })),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
  return NextResponse.json(respuesta);
}

export async function POST(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = visitaSchema.safeParse({ ...body, clienteId: params.id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    const resultado = demoRegistrarVisita(params.id, parsed.data);
    if (!resultado) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json(resultado, { status: 201 });
  }

  const cliente = await prisma.cliente.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!cliente) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  // El trigger SQL actualiza el LTV automáticamente al insertar
  const visita = await prisma.visita.create({
    data: {
      clienteId: params.id,
      monto: parsed.data.monto,
      tipo: parsed.data.tipo,
      notas: parsed.data.notas,
    },
  });

  // Acumulación automática de puntos cuando hay monto de compra
  const puntos = await acumularPuntos(params.id, parsed.data.monto);

  return NextResponse.json(
    {
      visita: {
        id: visita.id,
        clienteId: visita.clienteId,
        fecha: visita.fecha.toISOString(),
        monto: Number(visita.monto),
        notas: visita.notas,
        tipo: visita.tipo,
      },
      puntosOtorgados: puntos.puntosOtorgados,
      nuevoSaldo: puntos.nuevoSaldo,
    },
    { status: 201 }
  );
}
