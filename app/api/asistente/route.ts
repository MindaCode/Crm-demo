import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requiereRol } from '@/lib/auth/session';
import { construirEntradaInsights } from '@/lib/insights/datos';
import { responderAsistente } from '@/lib/asistente/engine';

/**
 * POST /api/asistente — copiloto del negocio.
 * Recibe un mensaje en lenguaje natural y responde con datos reales
 * del CRM más acciones ejecutables (reactivar clientes, crear campañas).
 *
 * Las acciones NO se ejecutan aquí: el panel de chat las dispara contra
 * los endpoints existentes (/api/insights/reactivar, /api/promociones),
 * reutilizando su validación y su gate demo/DB.
 */

const preguntaSchema = z.object({
  mensaje: z.string().trim().min(1).max(500),
});

export async function POST(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = preguntaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Mensaje inválido' }, { status: 400 });
  }

  try {
    const { entrada, marca } = await construirEntradaInsights();
    return NextResponse.json(responderAsistente(parsed.data.mensaje, entrada, marca));
  } catch (err) {
    console.error('[POST /api/asistente]', err);
    return NextResponse.json(
      { respuesta: 'Tuve un problema leyendo los datos del negocio. Intenta de nuevo en unos segundos.' },
      { status: 200 }
    );
  }
}
