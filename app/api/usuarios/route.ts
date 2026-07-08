import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { modoDemo } from '@/lib/demo/mode';
import { demoUsuarios } from '@/lib/demo/store';

/**
 * GET /api/usuarios → lista del staff activo del negocio.
 * Usado por la agenda para columnas del calendario y asignación de citas.
 */
// Sin esto Next optimiza el handler como estático y congela la respuesta
export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  if (await modoDemo()) return NextResponse.json(demoUsuarios());

  const usuarios = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, email: true, role: true },
  });

  return NextResponse.json(usuarios);
}
