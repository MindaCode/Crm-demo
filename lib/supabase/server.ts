import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

/** Cookie de sesión que @supabase/ssr pide escribir. */
type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Cliente Supabase para Server Components y API Routes.
 * Lee/escribe la sesión desde las cookies de la request actual.
 * Las operaciones quedan sujetas a RLS según el usuario autenticado.
 */
export function createClient() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Llamado desde un Server Component (solo lectura de cookies):
            // el middleware se encarga de refrescar la sesión, así que
            // es seguro ignorar el error de escritura.
          }
        },
      },
    }
  );
}
