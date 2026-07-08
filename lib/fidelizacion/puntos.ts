import { prisma } from '@/lib/prisma/client';

/**
 * Lógica de negocio del sistema de puntos (fidelización).
 * Se ejecuta SOLO en el servidor (API Routes).
 *
 * Reglas:
 * - El ratio puntos/compra y el umbral de canje viven en la tabla
 *   sistema_recompensa (fila activa más reciente).
 * - acumularPuntos se invoca automáticamente al registrar una Visita
 *   con monto > 0 (ver app/api/puntos/route.ts y visitas).
 * - canjearPuntos valida saldo y umbral, descuenta y registra el canje
 *   dentro de una transacción para evitar dobles canjes concurrentes.
 */

/** Configuración del programa de puntos normalizada a números planos. */
export interface ConfigRecompensa {
  puntosPorCompra: number;
  umbralCanje: number;
  descripcionRecompensa: string;
}

/** Obtiene la configuración activa del sistema de recompensas. */
export async function getConfigRecompensa(): Promise<ConfigRecompensa> {
  const config = await prisma.sistemaRecompensa.findFirst({
    where: { activo: true },
    orderBy: { createdAt: 'desc' },
  });
  // Fallback seguro si el tenant aún no configuró el programa
  if (!config) {
    return { puntosPorCompra: 1, umbralCanje: 100, descripcionRecompensa: 'Descuento de cortesía' };
  }
  return {
    puntosPorCompra: Number(config.puntosPorCompra),
    umbralCanje: config.umbralCanje,
    descripcionRecompensa: config.descripcionRecompensa,
  };
}

/**
 * Acumula puntos para un cliente según el monto de su compra.
 * @param clienteId  UUID del cliente.
 * @param montoCompra Monto de la compra (en moneda del tenant).
 * @returns Puntos otorgados y nuevo saldo del cliente.
 */
export async function acumularPuntos(
  clienteId: string,
  montoCompra: number
): Promise<{ puntosOtorgados: number; nuevoSaldo: number }> {
  if (montoCompra <= 0) {
    const cliente = await prisma.cliente.findUniqueOrThrow({
      where: { id: clienteId },
      select: { puntosAcumulados: true },
    });
    return { puntosOtorgados: 0, nuevoSaldo: cliente.puntosAcumulados };
  }

  const config = await getConfigRecompensa();
  // Los puntos siempre se redondean hacia abajo (política comercial)
  const puntosOtorgados = Math.floor(montoCompra * Number(config.puntosPorCompra));

  const cliente = await prisma.cliente.update({
    where: { id: clienteId },
    data: { puntosAcumulados: { increment: puntosOtorgados } },
    select: { puntosAcumulados: true },
  });

  return { puntosOtorgados, nuevoSaldo: cliente.puntosAcumulados };
}

/**
 * Canjea puntos de un cliente por una recompensa.
 * Valida saldo suficiente y umbral mínimo dentro de una transacción.
 * @throws Error con mensaje legible si el canje no es válido.
 */
export async function canjearPuntos(
  clienteId: string,
  puntos: number,
  descripcion: string
): Promise<{ nuevoSaldo: number }> {
  const config = await getConfigRecompensa();

  return prisma.$transaction(async (tx) => {
    const cliente = await tx.cliente.findUniqueOrThrow({
      where: { id: clienteId },
      select: { puntosAcumulados: true },
    });

    if (puntos < config.umbralCanje) {
      throw new Error(
        `El canje mínimo es de ${config.umbralCanje} puntos según la configuración vigente`
      );
    }
    if (cliente.puntosAcumulados < puntos) {
      throw new Error(
        `Saldo insuficiente: el cliente tiene ${cliente.puntosAcumulados} puntos`
      );
    }

    const actualizado = await tx.cliente.update({
      where: { id: clienteId },
      data: { puntosAcumulados: { decrement: puntos } },
      select: { puntosAcumulados: true },
    });

    await tx.canjeRecompensa.create({
      data: { clienteId, puntosCanjeados: puntos, descripcion },
    });

    return { nuevoSaldo: actualizado.puntosAcumulados };
  });
}
