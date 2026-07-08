import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { canjeSchema, recompensaSchema } from '@/lib/utils/validators';
import { canjearPuntos, getConfigRecompensa } from '@/lib/fidelizacion/puntos';
import { modoDemo } from '@/lib/demo/mode';
import { demoActualizarRecompensa, demoCanjear, demoConfigRecompensa } from '@/lib/demo/store';

/**
 * API del sistema de puntos.
 * GET   → configuración vigente del programa de recompensas.
 * PATCH → actualiza la configuración (solo ADMIN).
 * POST  → canjea puntos de un cliente (STAFF+).
 */

export async function GET() {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  if (await modoDemo()) return NextResponse.json(demoConfigRecompensa());

  const config = await getConfigRecompensa();
  return NextResponse.json(config);
}

export async function PATCH(request: NextRequest) {
  const auth = await requiereRol('ADMIN');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = recompensaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    return NextResponse.json(demoActualizarRecompensa(parsed.data));
  }

  // Desactiva la configuración anterior y crea la nueva (historial auditable)
  await prisma.$transaction([
    prisma.sistemaRecompensa.updateMany({
      where: { activo: true },
      data: { activo: false },
    }),
    prisma.sistemaRecompensa.create({
      data: { ...parsed.data, activo: true },
    }),
  ]);

  const config = await getConfigRecompensa();
  return NextResponse.json(config);
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = canjeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const resultado = (await modoDemo())
      ? demoCanjear(parsed.data.clienteId, parsed.data.puntos, parsed.data.descripcion)
      : await canjearPuntos(parsed.data.clienteId, parsed.data.puntos, parsed.data.descripcion);
    return NextResponse.json(resultado, { status: 201 });
  } catch (e) {
    // Errores de negocio (saldo insuficiente, umbral) → 422 con mensaje
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'No se pudo canjear' },
      { status: 422 }
    );
  }
}
