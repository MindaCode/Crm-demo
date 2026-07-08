import { NextResponse } from 'next/server';
import type { Rol, User } from '@/types';

/**
 * MODO DEMO — sin base de datos ni sesión real.
 * Cualquier visitante tiene acceso completo con rol ADMIN.
 */
const DEMO_USER: User = {
  id: 'demo',
  email: 'demo@mindacode.com',
  nombre: 'Admin Demo',
  role: 'ADMIN' as Rol,
};

export async function getUsuarioActual(): Promise<User | null> {
  return DEMO_USER;
}

export async function requiereRol(
  _rolMinimo: Rol
): Promise<{ usuario: User; response?: never } | { usuario?: never; response: NextResponse }> {
  return { usuario: DEMO_USER };
}
