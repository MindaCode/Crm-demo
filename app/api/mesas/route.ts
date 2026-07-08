import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { mesasOcupadas } from '@/lib/reservas/disponibilidad';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearMesa, demoMesas, demoMesasConDisponibilidad } from '@/lib/demo/store';

/**
 * API de mesas del restaurante.
 * GET  /api/mesas                 → todas las mesas.
 * GET  /api/mesas?fecha&hora      → mesas con flag `libre` para ese slot.
 * POST /api/mesas                 → crea una mesa (ADMIN).
 */

const mesaSchema = z.object({
  numero: z.coerce.number().int().min(1),
  capacidad: z.coerce.number().int().min(1).max(50),
  zona: z.enum(['INTERIOR', 'TERRAZA', 'BARRA']),
  disponible: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const sp = request.nextUrl.searchParams;
  const fecha = sp.get('fecha');
  const hora = sp.get('hora');

  if (await modoDemo()) {
    return NextResponse.json(
      fecha && hora ? demoMesasConDisponibilidad(fecha, hora) : demoMesas()
    );
  }

  const mesas = await prisma.mesa.findMany({ orderBy: { numero: 'asc' } });

  // Sin slot: devuelve el catálogo plano de mesas
  if (!fecha || !hora) {
    return NextResponse.json(mesas);
  }

  // Con slot: marca disponibilidad para esa fecha/hora
  const ocupadas = await mesasOcupadas(fecha, hora);
  return NextResponse.json(
    mesas.map((m) => ({
      ...m,
      libre: m.disponible && !ocupadas.has(m.id),
    }))
  );
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('ADMIN');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = mesaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    const mesa = demoCrearMesa(parsed.data);
    if (!mesa) return NextResponse.json({ error: 'Ya existe una mesa con ese número' }, { status: 409 });
    return NextResponse.json(mesa, { status: 201 });
  }

  const existe = await prisma.mesa.findUnique({ where: { numero: parsed.data.numero } });
  if (existe) {
    return NextResponse.json({ error: 'Ya existe una mesa con ese número' }, { status: 409 });
  }

  const mesa = await prisma.mesa.create({ data: parsed.data });
  return NextResponse.json(mesa, { status: 201 });
}
