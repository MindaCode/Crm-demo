import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { getTenantConfig } from '@/lib/tenant/config';
import { requiereRol } from '@/lib/auth/session';
import { tenantConfigSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoActualizarTenant } from '@/lib/demo/store';

/**
 * API de configuración White-Label del tenant.
 * GET   → configuración vigente (cualquier usuario autenticado).
 * PATCH → actualiza marca/colores/módulos (solo ADMIN).
 */

export async function GET() {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const config = await getTenantConfig();
  return NextResponse.json(config);
}

export async function PATCH(request: NextRequest) {
  const auth = await requiereRol('ADMIN');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = tenantConfigSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    // El White-Label funciona también en demo: los cambios viven en memoria
    return NextResponse.json(demoActualizarTenant(parsed.data));
  }

  const actual = await getTenantConfig();
  await prisma.tenantConfig.update({
    where: { id: actual.id },
    data: parsed.data,
  });

  // Devuelve la configuración resultante ya normalizada
  const actualizada = await getTenantConfig();
  return NextResponse.json(actualizada);
}
