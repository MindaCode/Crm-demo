import type { PuntoCrecimiento, PuntoIngresos, RetencionMes } from '@/types';

/**
 * Series temporales del dashboard — funciones puras.
 * Reciben filas planas (del store demo o de Prisma, da igual) y devuelven
 * las series que consumen los gráficos, con la granularidad adaptada al
 * rango elegido: 30d se ve por día, 90/180d por semana; los gráficos
 * mensuales pasan de 6 a 12 meses cuando el rango es 180d.
 */

const DIA_MS = 86_400_000;

/** Cuántos meses cubren los gráficos mensuales según el rango. */
export function mesesPorRango(dias: number): number {
  return dias >= 180 ? 12 : 6;
}

/** Ingresos por bucket: diario si el rango es ≤30 días, semanal si es mayor. */
export function serieIngresos(
  visitas: { fecha: string; monto: number }[],
  dias: number,
  ahora = new Date()
): PuntoIngresos[] {
  const bucketDias = dias <= 30 ? 1 : 7;
  const numBuckets = Math.ceil(dias / bucketDias);

  // La ventana termina al final de HOY para incluir el día en curso
  const finVentana = new Date(ahora);
  finVentana.setHours(0, 0, 0, 0);
  finVentana.setDate(finVentana.getDate() + 1);
  const inicio = new Date(finVentana.getTime() - numBuckets * bucketDias * DIA_MS);

  const formato = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });
  const buckets: PuntoIngresos[] = Array.from({ length: numBuckets }, (_, i) => ({
    etiqueta: formato.format(new Date(inicio.getTime() + i * bucketDias * DIA_MS)),
    ingresos: 0,
  }));

  for (const v of visitas) {
    if (v.monto <= 0) continue;
    const t = new Date(v.fecha);
    if (isNaN(t.getTime()) || t < inicio || t >= finVentana) continue;
    const idx = Math.floor((t.getTime() - inicio.getTime()) / (bucketDias * DIA_MS));
    const bucket = buckets[idx];
    if (bucket) bucket.ingresos += v.monto;
  }

  for (const b of buckets) b.ingresos = Math.round(b.ingresos);
  return buckets;
}

/** Rango [inicio, fin) del mes i-ésimo contando hacia atrás desde hoy. */
function ventanaMes(offsetDesdeElMasAntiguo: number, meses: number, ahora: Date): [Date, Date] {
  const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - (meses - 1) + offsetDesdeElMasAntiguo, 1);
  const fin = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 1);
  return [inicio, fin];
}

function formatoMes(meses: number): Intl.DateTimeFormat {
  // Con 12 meses el año evita ambigüedad ("ago 25"); con 6 basta el mes
  return new Intl.DateTimeFormat(
    'es-PE',
    meses > 6 ? { month: 'short', year: '2-digit' } : { month: 'short' }
  );
}

/** Altas por mes + clientes con al menos una visita en el mes. */
export function serieCrecimiento(
  clientes: { createdAt: string }[],
  visitas: { clienteId: string; fecha: string }[],
  meses: number,
  ahora = new Date()
): PuntoCrecimiento[] {
  const fmt = formatoMes(meses);
  return Array.from({ length: meses }, (_, i) => {
    const [inicio, fin] = ventanaMes(i, meses, ahora);
    const nuevos = clientes.filter((c) => {
      const alta = new Date(c.createdAt);
      return alta >= inicio && alta < fin;
    }).length;
    const activos = new Set(
      visitas
        .filter((v) => {
          const f = new Date(v.fecha);
          return f >= inicio && f < fin;
        })
        .map((v) => v.clienteId)
    ).size;
    return { mes: fmt.format(inicio), nuevos, activos };
  });
}

/** Clientes con 2+ visitas por mes (retención). */
export function serieRetencion(
  visitas: { clienteId: string; fecha: string }[],
  meses: number,
  ahora = new Date()
): RetencionMes[] {
  const fmt = formatoMes(meses);
  return Array.from({ length: meses }, (_, i) => {
    const [inicio, fin] = ventanaMes(i, meses, ahora);
    const porCliente = new Map<string, number>();
    for (const v of visitas) {
      const f = new Date(v.fecha);
      if (f >= inicio && f < fin) {
        porCliente.set(v.clienteId, (porCliente.get(v.clienteId) ?? 0) + 1);
      }
    }
    return {
      mes: fmt.format(inicio),
      clientesRetenidos: [...porCliente.values()].filter((n) => n >= 2).length,
    };
  });
}
