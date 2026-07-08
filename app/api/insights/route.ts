import { NextResponse, type NextRequest } from 'next/server';
import { requiereRol } from '@/lib/auth/session';
import { construirEntradaInsights } from '@/lib/insights/datos';
import { calcularDetalleCliente, calcularRadar } from '@/lib/insights/engine';

/**
 * API del Radar de clientes (motor de insights).
 *
 * GET /api/insights              → RadarData completo (segmentos RFM,
 *                                  prioridades de contacto, cumpleaños,
 *                                  pulso de hoy y narrativa semanal).
 * GET /api/insights?clienteId=x  → lectura individual + fechas de visitas
 *                                  (para el heatmap del perfil).
 *
 * El motor es una función pura: recibe los mismos datos planos venga
 * la información de Prisma o del store demo (lib/insights/datos.ts).
 */

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const clienteId = request.nextUrl.searchParams.get('clienteId');

  try {
    const { entrada, marca } = await construirEntradaInsights();

    // Lectura individual para el perfil del cliente
    if (clienteId) {
      const cliente = entrada.clientes.find((c) => c.id === clienteId);
      if (!cliente) {
        return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
      }
      const ltvs = entrada.clientes.map((c) => c.ltv).sort((a, b) => a - b);
      const ltvP75 = ltvs[Math.floor(ltvs.length * 0.75)] ?? 0;
      const fechas = entrada.visitas.filter((v) => v.clienteId === clienteId).map((v) => v.fecha);
      return NextResponse.json(calcularDetalleCliente(cliente, fechas, ltvP75, marca));
    }

    return NextResponse.json(calcularRadar(entrada));
  } catch (err) {
    console.error('[GET /api/insights]', err);
    return NextResponse.json({ error: 'No se pudo calcular el radar' }, { status: 500 });
  }
}
