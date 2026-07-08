import { prisma } from '@/lib/prisma/client';
import { getTenantConfig } from '@/lib/tenant/config';
import { formatMoney } from '@/lib/utils/formatters';
import { CLIENTE_LIST_INCLUDE, mapCliente } from '@/lib/clientes/mapper';
import { modoDemo } from '@/lib/demo/mode';
import { demoSnapshotInsights, demoTenant } from '@/lib/demo/store';
import type { EntradaInsights } from './engine';

/**
 * Construcción de la entrada del motor de insights.
 * Compartida por /api/insights y /api/asistente: ambos razonan sobre
 * el mismo snapshot plano del negocio (clientes, visitas, reservas y
 * citas de hoy), venga de Prisma o del store demo.
 */
export async function construirEntradaInsights(): Promise<{
  entrada: EntradaInsights;
  marca: string;
}> {
  if (await modoDemo()) {
    const snapshot = demoSnapshotInsights();
    const tenant = demoTenant();
    return {
      entrada: { ...snapshot, moneda: (m) => formatMoney(m, tenant.currency) },
      marca: tenant.brandName,
    };
  }

  const tenant = await getTenantConfig();
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const manana = new Date(hoy.getTime() + 86_400_000);
  const hace12meses = new Date(hoy.getTime() - 365 * 86_400_000);

  const [clientesFilas, visitasFilas, reservasFilas, citasFilas] = await Promise.all([
    prisma.cliente.findMany({ where: { deletedAt: null }, include: CLIENTE_LIST_INCLUDE }),
    prisma.visita.findMany({
      where: { deletedAt: null, fecha: { gte: hace12meses } },
      select: { clienteId: true, fecha: true, monto: true },
    }),
    prisma.reserva.findMany({
      where: { deletedAt: null, fecha: { gte: hoy, lt: manana } },
      select: {
        hora: true,
        estado: true,
        numPersonas: true,
        cliente: { select: { id: true, nombre: true, telefono: true } },
      },
    }),
    prisma.cita.findMany({
      where: { deletedAt: null, fecha: { gte: hoy, lt: manana } },
      select: {
        horaInicio: true,
        estado: true,
        servicioNombre: true,
        staff: { select: { id: true, nombre: true } },
      },
    }),
  ]);

  return {
    entrada: {
      clientes: clientesFilas.map(mapCliente),
      visitas: visitasFilas.map((v) => ({
        clienteId: v.clienteId,
        fecha: v.fecha.toISOString(),
        monto: Number(v.monto),
      })),
      reservasHoy: reservasFilas,
      citasHoy: citasFilas,
      moneda: (m) => formatMoney(m, tenant.currency),
    },
    marca: tenant.brandName,
  };
}
