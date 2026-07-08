import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { servicioSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearServicio, demoServicios } from '@/lib/demo/store';
import type { ServicioCatalogo } from '@/types';

/**
 * API del catálogo de servicios (módulo agenda).
 * GET  → lista completa (incluye inactivos para el CRUD).
 * POST → crea un servicio (STAFF+).
 */

/** Mapper de servicio Prisma → dominio serializable. */
function mapServicio(s: {
  id: string;
  nombre: string;
  duracionMinutos: number;
  precioBase: unknown;
  descripcion: string | null;
  activo: boolean;
}): ServicioCatalogo {
  return {
    id: s.id,
    nombre: s.nombre,
    duracionMinutos: s.duracionMinutos,
    precioBase: Number(s.precioBase),
    descripcion: s.descripcion,
    activo: s.activo,
  };
}

export async function GET() {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  if (await modoDemo()) return NextResponse.json(demoServicios());

  const servicios = await prisma.servicioCatalogo.findMany({
    where: { deletedAt: null },
    orderBy: { nombre: 'asc' },
  });

  return NextResponse.json(servicios.map(mapServicio));
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = servicioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    return NextResponse.json(demoCrearServicio(parsed.data), { status: 201 });
  }

  const servicio = await prisma.servicioCatalogo.create({ data: parsed.data });
  return NextResponse.json(mapServicio(servicio), { status: 201 });
}
