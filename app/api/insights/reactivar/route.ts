import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { modoDemo } from '@/lib/demo/mode';
import { demoRegistrarReactivacion } from '@/lib/demo/store';

/**
 * POST /api/insights/reactivar
 * Registra el envío de un mensaje 1-a-1 de reactivación desde el Radar.
 * Los envíos quedan agrupados bajo la campaña "Reactivación personalizada"
 * para que el módulo de marketing muestre el historial completo.
 */

const reactivarSchema = z.object({
  clienteId: z.string().uuid(),
  mensaje: z.string().trim().min(10).max(2000),
  canal: z.enum(['EMAIL', 'SMS', 'WHATSAPP']).default('WHATSAPP'),
});

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = reactivarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { clienteId, mensaje, canal } = parsed.data;

  if (await modoDemo()) {
    const enviado = demoRegistrarReactivacion(clienteId, mensaje, canal);
    return NextResponse.json({ ok: true, enviado });
  }

  const cliente = await prisma.cliente.findUnique({
    where: { id: clienteId, deletedAt: null },
    select: { id: true, email: true, telefono: true },
  });
  if (!cliente) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
  }

  // Campaña contenedora de los contactos 1-a-1 del Radar
  let promo = await prisma.promocion.findFirst({
    where: { titulo: 'Reactivación personalizada', deletedAt: null },
    select: { id: true },
  });
  promo ??= await prisma.promocion.create({
    data: {
      titulo: 'Reactivación personalizada',
      mensaje: 'Mensajes 1-a-1 enviados desde el Radar de clientes.',
      tipo: canal,
      segmentoTags: [],
    },
    select: { id: true },
  });

  const contacto = canal === 'EMAIL' ? cliente.email : cliente.telefono;
  await prisma.promocionEnvio.create({
    data: {
      promocionId: promo.id,
      clienteId,
      estado: contacto ? 'ENVIADO' : 'FALLIDO',
    },
  });

  return NextResponse.json({ ok: true, enviado: Boolean(contacto) });
}
