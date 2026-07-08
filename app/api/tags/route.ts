import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { tagSchema } from '@/lib/utils/validators';
import { mapTag } from '@/lib/clientes/mapper';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearTag, demoTags } from '@/lib/demo/store';

/**
 * API de tags de segmentación.
 * GET  → lista completa con conteo de clientes por tag.
 * POST → crea un tag nuevo (STAFF+). Nombre único.
 */

export async function GET() {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  if (await modoDemo()) return NextResponse.json(demoTags());

  try {
    const tags = await prisma.tag.findMany({
      orderBy: { nombre: 'asc' },
      include: { _count: { select: { clientes: true } } },
    });
    return NextResponse.json(
      tags.map((t) => ({ ...mapTag(t), totalClientes: t._count.clientes }))
    );
  } catch {
    // DB no disponible — devolver tags del store demo
    return NextResponse.json(demoTags());
  }
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = tagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    const tag = demoCrearTag(parsed.data);
    if (!tag) return NextResponse.json({ error: 'Ya existe un tag con ese nombre' }, { status: 409 });
    return NextResponse.json(tag, { status: 201 });
  }

  const existente = await prisma.tag.findUnique({ where: { nombre: parsed.data.nombre } });
  if (existente) {
    return NextResponse.json({ error: 'Ya existe un tag con ese nombre' }, { status: 409 });
  }

  const tag = await prisma.tag.create({ data: parsed.data });
  return NextResponse.json(mapTag(tag), { status: 201 });
}
