import type { Prisma } from '@prisma/client';
import type { Cliente, Tag } from '@/types';

/**
 * Mappers de Prisma → tipos de dominio serializables.
 * Convierten Decimal a number y Date a string ISO, que es el contrato
 * de las API Routes con el frontend.
 */

/** Shape de cliente con relaciones mínimas para la lista. */
export type ClienteConRelaciones = Prisma.ClienteGetPayload<{
  include: {
    tags: { include: { tag: true } };
    visitas: { select: { fecha: true }; orderBy: { fecha: 'desc' }; take: 1 };
  };
}>;

/** Include estándar para obtener un cliente de lista. */
export const CLIENTE_LIST_INCLUDE = {
  tags: { include: { tag: true } },
  visitas: {
    select: { fecha: true },
    orderBy: { fecha: 'desc' },
    take: 1,
    where: { deletedAt: null },
  },
} satisfies Prisma.ClienteInclude;

/** Convierte la fila Prisma de tag al tipo de dominio. */
export function mapTag(tag: { id: string; nombre: string; color: string; icono: string | null }): Tag {
  return { id: tag.id, nombre: tag.nombre, color: tag.color, icono: tag.icono };
}

/** Convierte la fila Prisma de cliente (con relaciones) al tipo de dominio. */
export function mapCliente(c: ClienteConRelaciones): Cliente {
  return {
    id: c.id,
    nombre: c.nombre,
    telefono: c.telefono,
    email: c.email,
    fechaNacimiento: c.fechaNacimiento
      ? c.fechaNacimiento.toISOString().slice(0, 10)
      : null,
    metadata: (c.metadata as Record<string, unknown> | null) ?? null,
    puntosAcumulados: c.puntosAcumulados,
    ltv: Number(c.ltv),
    createdAt: c.createdAt.toISOString(),
    tags: c.tags.map((ct) => mapTag(ct.tag)),
    ultimaVisita: c.visitas[0]?.fecha.toISOString() ?? null,
  };
}
