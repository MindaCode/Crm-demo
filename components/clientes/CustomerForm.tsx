'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { TagSelector } from './TagSelector';
import { clienteSchema } from '@/lib/utils/validators';
import type { Cliente, Tag } from '@/types';

/**
 * Formulario de creación/edición de cliente.
 * Valida con el mismo schema Zod que la API (errores por campo).
 */
export interface CustomerFormProps {
  /** Cliente existente para edición; undefined = creación. */
  cliente?: Cliente;
  /** Callback tras guardar exitosamente (recibe el cliente resultante). */
  onSaved?: (cliente: Cliente) => void;
}

type ErroresCampo = Partial<Record<'nombre' | 'telefono' | 'email' | 'fechaNacimiento', string>>;

export function CustomerForm({ cliente, onSaved }: CustomerFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [nombre, setNombre] = useState(cliente?.nombre ?? '');
  const [telefono, setTelefono] = useState(cliente?.telefono ?? '');
  const [email, setEmail] = useState(cliente?.email ?? '');
  const [fechaNacimiento, setFechaNacimiento] = useState(cliente?.fechaNacimiento ?? '');
  const [tags, setTags] = useState<Tag[]>(cliente?.tags ?? []);
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrores({});

    // Validación cliente con el mismo schema de la API
    const parsed = clienteSchema.safeParse({
      nombre,
      telefono,
      email,
      fechaNacimiento,
      tagIds: tags.map((t) => t.id),
    });
    if (!parsed.success) {
      const campos = parsed.error.flatten().fieldErrors;
      setErrores({
        nombre: campos.nombre?.[0],
        telefono: campos.telefono?.[0],
        email: campos.email?.[0],
        fechaNacimiento: campos.fechaNacimiento?.[0],
      });
      return;
    }

    setGuardando(true);
    try {
      const url = cliente ? `/api/clientes/${cliente.id}` : '/api/clientes';
      const res = await fetch(url, {
        method: cliente ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const text = await res.text();
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        throw new Error(
          res.ok ? 'Respuesta inesperada del servidor' : `Error ${res.status}: intenta de nuevo`
        );
      }
      if (!res.ok)
        throw new Error((body as { error?: string }).error ?? `Error ${res.status}`);

      toast(cliente ? 'Cliente actualizado' : 'Cliente creado', 'success');
      if (onSaved) {
        onSaved(body as Cliente);
      } else {
        router.push(`/clientes/${(body as Cliente).id}`);
      }
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al guardar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-5">
        {/* En mobile los campos se apilan; en desktop, 2 columnas */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Input
            label="Nombre *"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            error={errores.nombre}
            placeholder="Nombre y apellido"
          />
          <Input
            label="Teléfono"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            error={errores.telefono}
            placeholder="+51 999 999 999"
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errores.email}
            placeholder="cliente@correo.com"
          />
          <Input
            label="Fecha de nacimiento"
            type="date"
            value={fechaNacimiento}
            onChange={(e) => setFechaNacimiento(e.target.value)}
            error={errores.fechaNacimiento}
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-content-secondary">Tags</p>
          <TagSelector seleccionados={tags} onChange={setTags} />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => router.back()}>
            Cancelar
          </Button>
          <Button type="submit" loading={guardando}>
            {cliente ? 'Guardar cambios' : 'Crear cliente'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
