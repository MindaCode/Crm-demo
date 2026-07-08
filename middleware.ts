import { NextResponse, type NextRequest } from 'next/server';

/**
 * Middleware — MODO DEMO: sin autenticación requerida.
 * Todas las rutas están abiertas para que cualquier visitante
 * pueda explorar el producto sin crear una cuenta.
 */
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  // Protege todo excepto estáticos e imágenes optimizadas
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
