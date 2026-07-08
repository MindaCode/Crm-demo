import { createBrowserClient } from '@supabase/ssr';

/**
 * Cliente Supabase para el navegador (componentes 'use client').
 * Usa la anon key: las operaciones quedan sujetas a las políticas RLS.
 * Se usa para Auth, Storage (upload de logo) y Realtime (mesas/reservas).
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
