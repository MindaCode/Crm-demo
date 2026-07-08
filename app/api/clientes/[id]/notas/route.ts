import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { notaSchema } from '@/lib/utils/validators';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearNota, demoUsuarios } from '@/lib/demo/store';

/**
 * API de notas del staff sobre un cliente.
 * POST → agrega una nota firmada por el usuario autenticado.
 */

type Params = { params: { id: string } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: Params) {
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = notaSchema.safeParse({ ...body, clienteId: params.id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (await modoDemo()) {
    // El usuario demo firma la nota; si no existiera, firma el primer staff
    const autorDemo = demoUsuarios().find((u) => u.role === 'ADMIN') ?? demoUsuarios()[0];
    const nota = demoCrearNota(params.id, parsed.data.contenido, {
      id: auth.usuario.id,
      nombre: autorDemo?.nombre ?? auth.usuario.nombre,
    });
    if (!nota) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    return NextResponse.json(nota, { status: 201 });
  }

  const nota = await prisma.notaCliente.create({
    data: {
      clienteId: params.id,
      userId: auth.usuario.id,
      contenido: parsed.data.contenido,
    },
    include: { autor: { select: { id: true, nombre: true } } },
  });

  return NextResponse.json(
    {
      id: nota.id,
      clienteId: nota.clienteId,
      contenido: nota.contenido,
      createdAt: nota.createdAt.toISOString(),
      autor: nota.autor,
    },
    { status: 201 }
  );
}
