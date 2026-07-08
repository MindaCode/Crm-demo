import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/client';
import { requiereRol } from '@/lib/auth/session';
import { clienteSchema } from '@/lib/utils/validators';
import { CLIENTE_LIST_INCLUDE, mapCliente } from '@/lib/clientes/mapper';
import { modoDemo } from '@/lib/demo/mode';
import { demoCrearCliente, demoListarClientes } from '@/lib/demo/store';
import type { Cliente, Paginated } from '@/types';

const ORDENES_DB: Record<string, Prisma.ClienteOrderByWithRelationInput> = {
  nombre: { nombre: 'asc' },
  ltv: { ltv: 'desc' },
  puntos: { puntosAcumulados: 'desc' },
  createdAt: { createdAt: 'desc' },
};

export async function GET(request: NextRequest) {
  const auth = await requiereRol('VIEWER');
  if (auth.response) return auth.response;

  const sp = request.nextUrl.searchParams;
  const q = sp.get('q')?.trim() ?? '';
  const tagIds = sp.get('tags')?.split(',').filter(Boolean) ?? [];
  const orderBy = sp.get('orderBy') ?? 'createdAt';
  const order = sp.get('order') === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Number(sp.get('page') ?? 1));
  const limit = Math.min(100, Math.max(1, Number(sp.get('limit') ?? 20)));

  // Sin base de datos → store demo (misma semántica de filtros/orden)
  if (await modoDemo()) {
    return NextResponse.json(demoListarClientes({ q, tagIds, orderBy, order, page, limit }));
  }

  // Filtro combinado: búsqueda ilike en nombre/email/teléfono + tags (ANY)
  const where: Prisma.ClienteWhereInput = {
    deletedAt: null,
    ...(q
      ? {
          OR: [
            { nombre: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { telefono: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(tagIds.length > 0 ? { tags: { some: { tagId: { in: tagIds } } } } : {}),
  };

  let total: number;
  try {
    total = await prisma.cliente.count({ where });
  } catch {
    return NextResponse.json(demoListarClientes({ q, tagIds, orderBy, order, page, limit }));
  }

  let data: Cliente[];

  if (orderBy === 'ultimaVisita') {
    // DECISIÓN ARQUITECTURAL: Prisma no soporta ORDER BY MAX(relación).
    // A escala PYME (miles de clientes) es aceptable resolver el orden
    // en memoria: se obtienen los ids filtrados, la última visita por
    // cliente con un solo groupBy, se ordena y se pagina el slice.
    const ids = (await prisma.cliente.findMany({ where, select: { id: true } })).map((c) => c.id);
    const ultimas = await prisma.visita.groupBy({
      by: ['clienteId'],
      where: { clienteId: { in: ids }, deletedAt: null },
      _max: { fecha: true },
    });
    const fechaPorCliente = new Map(ultimas.map((u) => [u.clienteId, u._max.fecha?.getTime() ?? 0]));
    ids.sort((a, b) => {
      const diff = (fechaPorCliente.get(a) ?? 0) - (fechaPorCliente.get(b) ?? 0);
      return order === 'asc' ? diff : -diff;
    });
    const pagina = ids.slice((page - 1) * limit, page * limit);
    const filas = await prisma.cliente.findMany({
      where: { id: { in: pagina } },
      include: CLIENTE_LIST_INCLUDE,
    });
    // Restaura el orden del slice (findMany no garantiza orden de `in`)
    const porId = new Map(filas.map((f) => [f.id, f]));
    data = pagina
      .map((id) => porId.get(id))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map(mapCliente);
  } else {
    const ordenBase = ORDENES_DB[orderBy] ?? ORDENES_DB['createdAt']!;
    // Aplica la dirección pedida sobre la columna del orden base
    const campo = Object.keys(ordenBase)[0] as keyof Prisma.ClienteOrderByWithRelationInput;
    const filas = await prisma.cliente.findMany({
      where,
      include: CLIENTE_LIST_INCLUDE,
      orderBy: { [campo]: order },
      skip: (page - 1) * limit,
      take: limit,
    });
    data = filas.map(mapCliente);
  }

  const respuesta: Paginated<Cliente> = {
    data,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
  return NextResponse.json(respuesta);
}

export async function POST(request: NextRequest) {
  const auth = await requiereRol('STAFF');
  if (auth.response) return auth.response;

  const body = await request.json();
  const parsed = clienteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', detalles: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { tagIds, fechaNacimiento, metadata, ...datos } = parsed.data;

  if (await modoDemo()) {
    return NextResponse.json(
      demoCrearCliente({ ...datos, fechaNacimiento, tagIds, metadata }),
      { status: 201 }
    );
  }

  try {
    const creado = await prisma.cliente.create({
      data: {
        ...datos,
        metadata: metadata as Prisma.InputJsonValue | undefined,
        fechaNacimiento: fechaNacimiento ? new Date(fechaNacimiento + 'T00:00:00Z') : undefined,
        ...(tagIds && tagIds.length > 0
          ? { tags: { create: tagIds.map((tagId) => ({ tagId })) } }
          : {}),
      },
      include: CLIENTE_LIST_INCLUDE,
    });
    return NextResponse.json(mapCliente(creado), { status: 201 });
  } catch (err) {
    console.error('[POST /api/clientes]', err);
    return NextResponse.json(
      { error: 'Base de datos no disponible. Intenta en unos momentos.' },
      { status: 503 }
    );
  }
}
