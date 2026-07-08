import { PrismaClient } from '@prisma/client';

/**
 * Cliente Prisma singleton.
 * En desarrollo, Next.js recarga módulos en caliente; cachear la
 * instancia en globalThis evita agotar el pool de conexiones.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
