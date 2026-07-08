import { prisma } from '@/lib/prisma/client';

/**
 * Gate del MODO DEMO.
 *
 * La demo debe verse viva aunque no exista base de datos (o esté vacía).
 * Este módulo decide UNA sola vez por ventana de 5 minutos si la app
 * opera contra Prisma o contra el store demo en memoria:
 *
 * - DB accesible y con clientes  → datos reales.
 * - DB caída, sin configurar o vacía → store demo (lib/demo/store.ts).
 *
 * El sondeo tiene timeout corto (2.5s) para que una DB caída no
 * arrastre el connect_timeout de 10s a cada request.
 * Se puede forzar con la env var DEMO_MODE=true|false.
 */

let cache: { demo: boolean; expira: number } | null = null;
let sondeoEnCurso: Promise<boolean> | null = null;

async function sondearBaseDeDatos(): Promise<boolean> {
  try {
    const total = await Promise.race([
      prisma.cliente.count(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('db-timeout')), 2500)
      ),
    ]);
    return total === 0;
  } catch {
    return true;
  }
}

/** ¿Debe la app servirse desde el store demo en memoria? */
export async function modoDemo(): Promise<boolean> {
  if (process.env.DEMO_MODE === 'true') return true;
  if (process.env.DEMO_MODE === 'false') return false;

  if (cache && Date.now() < cache.expira) return cache.demo;

  // Un solo sondeo concurrente: las demás requests esperan el resultado
  sondeoEnCurso ??= sondearBaseDeDatos().then((demo) => {
    cache = { demo, expira: Date.now() + 5 * 60_000 };
    sondeoEnCurso = null;
    return demo;
  });
  return sondeoEnCurso;
}
