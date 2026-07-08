import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { getConfigRecompensa } from '@/lib/fidelizacion/puntos';
import { mesesPorRango, serieCrecimiento, serieIngresos, serieRetencion } from '@/lib/analytics/series';
import { modoDemo } from '@/lib/demo/mode';
import { demoAnalytics } from '@/lib/demo/store';
import type { AnalyticsData, TagDistribucion } from '@/types';

const DIAS_POR_RANGO: Record<string, number> = { '30d': 30, '90d': 90, '180d': 180 };

/** Variación % con guardia de división por cero. */
function pct(actual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const range = request.nextUrl.searchParams.get('range') ?? '30d';
  const dias = DIAS_POR_RANGO[range] ?? 30;

  // Sin base de datos → todo se calcula del dataset demo (nada inventado)
  if (await modoDemo()) return NextResponse.json(demoAnalytics(dias));

  try {
    const ahora = new Date();
    const meses = mesesPorRango(dias);
    const inicioRango = new Date(ahora.getTime() - dias * 86_400_000);
    const inicioMeses = new Date(ahora.getFullYear(), ahora.getMonth() - (meses - 1), 1);
    // Una sola ventana de visitas cubre series, retención y afluencia
    const inicioDatos = inicioMeses < inicioRango ? inicioMeses : inicioRango;
    const inicioHoy = new Date(ahora);
    inicioHoy.setHours(0, 0, 0, 0);
    const hace7dias = new Date(inicioHoy.getTime() - 7 * 86_400_000);
    const fin7dias = new Date(hace7dias.getTime() + (ahora.getTime() - inicioHoy.getTime()));
    const hace30dias = new Date(ahora.getTime() - 30 * 86_400_000);
    const hace60dias = new Date(ahora.getTime() - 60 * 86_400_000);

    const [
      clientesFilas,
      visitasFilas,
      visitasHoy,
      visitasMismoDiaPasado,
      ingresos,
      ingresosPrev,
      topLtvFilas,
      recompensaConfig,
      canjeados,
      puntosStats,
      tagsFilas,
      conAlgunTag,
    ] = await Promise.all([
      prisma.cliente.findMany({ where: { deletedAt: null }, select: { createdAt: true } }),
      prisma.visita.findMany({
        where: { deletedAt: null, fecha: { gte: inicioDatos } },
        select: { clienteId: true, fecha: true, monto: true },
      }),
      prisma.visita.count({ where: { deletedAt: null, fecha: { gte: inicioHoy } } }),
      prisma.visita.count({ where: { deletedAt: null, fecha: { gte: hace7dias, lte: fin7dias } } }),
      prisma.visita.aggregate({
        where: { deletedAt: null, fecha: { gte: hace30dias }, monto: { gt: 0 } },
        _sum: { monto: true },
        _count: { id: true },
      }),
      prisma.visita.aggregate({
        where: { deletedAt: null, fecha: { gte: hace60dias, lt: hace30dias }, monto: { gt: 0 } },
        _sum: { monto: true },
        _count: { id: true },
      }),
      prisma.cliente.findMany({
        where: { deletedAt: null, ltv: { gt: 0 } },
        orderBy: { ltv: 'desc' },
        take: 10,
        select: { id: true, nombre: true, ltv: true },
      }),
      getConfigRecompensa(),
      prisma.canjeRecompensa.aggregate({
        where: { fecha: { gte: hace30dias } },
        _sum: { puntosCanjeados: true },
      }),
      prisma.cliente.aggregate({
        where: { deletedAt: null, puntosAcumulados: { gt: 0 } },
        _count: { id: true },
        _avg: { puntosAcumulados: true },
      }),
      prisma.tag.findMany({
        include: { _count: { select: { clientes: true } } },
      }),
      prisma.cliente.count({ where: { deletedAt: null, tags: { some: {} } } }),
    ]);

    const listosParaCanje = await prisma.cliente.count({
      where: { deletedAt: null, puntosAcumulados: { gte: recompensaConfig.umbralCanje } },
    });

    // Filas planas para las funciones puras de series
    const visitasPlanas = visitasFilas.map((v) => ({
      clienteId: v.clienteId,
      fecha: v.fecha.toISOString(),
      monto: Number(v.monto),
    }));
    const clientesPlanos = clientesFilas.map((c) => ({ createdAt: c.createdAt.toISOString() }));

    // --- KPIs y tendencias ----------------------------------------
    const clientesTotales = clientesFilas.length;
    const nuevosEsteMes = clientesFilas.filter((c) => c.createdAt >= hace30dias).length;
    const nuevosPrev = clientesFilas.filter(
      (c) => c.createdAt >= hace60dias && c.createdAt < hace30dias
    ).length;

    const ingresos30 = Number(ingresos._sum.monto ?? 0);
    const ingresosPrev30 = Number(ingresosPrev._sum.monto ?? 0);
    const ticket30 = ingresos._count.id ? ingresos30 / ingresos._count.id : 0;
    const ticketPrev = ingresosPrev._count.id ? ingresosPrev30 / ingresosPrev._count.id : 0;

    // Retención 30d: de los que visitaron, % con 2+ visitas
    const visitas30PorCliente = new Map<string, number>();
    for (const v of visitasPlanas) {
      if (new Date(v.fecha) >= hace30dias) {
        visitas30PorCliente.set(v.clienteId, (visitas30PorCliente.get(v.clienteId) ?? 0) + 1);
      }
    }
    const activos30 = visitas30PorCliente.size;
    const repetidores = [...visitas30PorCliente.values()].filter((n) => n >= 2).length;

    // --- Afluencia (día × franja de 2h) dentro del rango ------------
    const celdas = new Map<string, number>();
    for (const v of visitasFilas) {
      if (v.fecha < inicioRango) continue;
      const clave = `${v.fecha.getDay()}-${Math.floor(v.fecha.getHours() / 2)}`;
      celdas.set(clave, (celdas.get(clave) ?? 0) + 1);
    }
    const afluencia = [...celdas.entries()].map(([clave, cuenta]) => {
      const [dia = 0, franja = 0] = clave.split('-').map(Number);
      return { dia, franja, visitas: cuenta };
    });

    // --- Distribución por tags --------------------------------------
    const tagsDist: TagDistribucion[] = tagsFilas
      .map((t) => ({ nombre: t.nombre, cantidad: t._count.clientes, color: t.color }))
      .filter((t) => t.cantidad > 0)
      .sort((a, b) => b.cantidad - a.cantidad);
    const sinEtiqueta = clientesTotales - conAlgunTag;
    if (sinEtiqueta > 0) tagsDist.push({ nombre: 'Sin etiqueta', cantidad: sinEtiqueta, color: '#94a3b8' });

    const respuesta: AnalyticsData = {
      kpis: {
        clientesTotales,
        nuevosEsteMes,
        visitasHoy,
        ingresosDelMes: Math.round(ingresos30),
        ticketPromedio: Math.round(ticket30 * 10) / 10,
        tasaRetencion: activos30 ? Math.round((repetidores / activos30) * 100) : 0,
      },
      tendencias: {
        ingresos: pct(ingresos30, ingresosPrev30),
        nuevos: pct(nuevosEsteMes, nuevosPrev),
        visitas: pct(visitasHoy, visitasMismoDiaPasado),
        ticket: pct(ticket30, ticketPrev),
      },
      lealtad: {
        conPuntos: puntosStats._count.id,
        canjeadosMes: Number(canjeados._sum.puntosCanjeados ?? 0),
        listosParaCanje,
        promedioPuntos: Math.round(Number(puntosStats._avg.puntosAcumulados ?? 0)),
      },
      retencion: serieRetencion(visitasPlanas, meses, ahora),
      afluencia,
      topLtv: topLtvFilas.map((c) => ({ id: c.id, nombre: c.nombre, ltv: Number(c.ltv) })),
      ingresosSerie: serieIngresos(visitasPlanas, dias, ahora),
      crecimientoSerie: serieCrecimiento(clientesPlanos, visitasPlanas, meses, ahora),
      tagsDist,
    };

    return NextResponse.json(respuesta);
  } catch {
    // DB no disponible a mitad de camino → datos demo
    return NextResponse.json(demoAnalytics(dias));
  }
}
