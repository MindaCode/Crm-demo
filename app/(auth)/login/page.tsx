'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { loginSchema } from '@/lib/utils/validators';

/**
 * Página de login (Supabase Auth, email + contraseña).
 * Validación Zod por campo + manejo de credenciales inválidas.
 * Luce la marca White-Label del tenant (logo, nombre y colores).
 */
export default function LoginPage() {
  const router = useRouter();
  const { config } = useTenantConfig();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errores, setErrores] = useState<{ email?: string; password?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrores({});
    setErrorGeneral(null);

    // Validación de formato antes de tocar la red
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const campos = parsed.error.flatten().fieldErrors;
      setErrores({ email: campos.email?.[0], password: campos.password?.[0] });
      return;
    }

    setCargando(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);

    if (error) {
      // Mensaje genérico: no revelar si el email existe o no
      setErrorGeneral(
        error.message === 'Invalid login credentials'
          ? 'Email o contraseña incorrectos'
          : 'No se pudo iniciar sesión. Intenta nuevamente.'
      );
      setCargando(false);
      return;
    }

    router.replace('/');
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      {/* Marca del tenant */}
      <div className="mb-6 flex flex-col items-center gap-2">
        {config.logoUrl ? (
          <Image
            src={config.logoUrl}
            alt={config.brandName}
            width={56}
            height={56}
            className="h-14 w-14 rounded-xl object-contain"
          />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-primary text-xl font-bold text-white">
            {config.brandName.charAt(0)}
          </span>
        )}
        <h1 className="text-lg font-bold text-content-primary">{config.brandName}</h1>
        <p className="text-xs text-content-secondary">Ingresa con tu cuenta de staff</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errores.email}
          placeholder="tu@negocio.com"
        />
        <Input
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errores.password}
          placeholder="••••••••"
        />

        {errorGeneral && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-400">
            {errorGeneral}
          </p>
        )}

        <Button type="submit" loading={cargando} className="w-full">
          Iniciar sesión
        </Button>
      </form>
    </Card>
  );
}
