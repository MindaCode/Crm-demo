import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { enviarPromocion } from '@/lib/marketing/sender';
import { modoDemo } from '@/lib/demo/mode';
import { demoEnviarPromocion } from '@/lib/demo/store';

/**
 * POST /api/promociones/[id]/enviar
 * Despacha la campaña a todo su segmento a través del proveedor
 * de mensajería configurado (stub desacoplado) y registra cada
 * envío en promocion_envios.
 */

type Params = { params: { id: string } };

export async function POST(_request: NextRequest, { params }: Params) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  if (await modoDemo()) {
    const resumen = demoEnviarPromocion(params.id);
    if (!resumen) return NextResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
    return NextResponse.json(resumen);
  }

  const promocion = await prisma.promocion.findUnique({
    where: { id: params.id, deletedAt: null },
    select: { id: true },
  });
  if (!promocion) {
    return NextResponse.json({ error: 'Promoción no encontrada' }, { status: 404 });
  }

  const resumen = await enviarPromocion(params.id);
  return NextResponse.json(resumen);
}
