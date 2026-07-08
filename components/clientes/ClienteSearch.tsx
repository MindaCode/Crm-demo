'use client';

import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useDebounce } from '@/hooks/useDebounce';
import { useToast } from '@/components/ui/Toast';
import type { Cliente, Paginated } from '@/types';

/**
 * Buscador de cliente con autocompletado + creación rápida inline.
 * Reutilizado por los formularios de Reserva (restaurante) y Cita (agenda).
 */
export interface ClienteSearchProps {
  /** Cliente actualmente seleccionado. */
  seleccionado: Pick<Cliente, 'id' | 'nombre'> | null;
  /** Recibe el cliente elegido, o null al pulsar "Cambiar". */
  onSelect: (cliente: Pick<Cliente, 'id' | 'nombre'> | null) => void;
}

export function ClienteSearch({ seleccionado, onSelect }: ClienteSearchProps) {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<Cliente[]>([]);
  const [creando, setCreando] = useState(false);
  const q = useDebounce(busqueda, 300);

  // Autocompletado contra la API de clientes
  useEffect(() => {
    if (q.trim().length < 2) {
      setResultados([]);
      return;
    }
    let cancelado = false;
    void fetch(`/api/clientes?q=${encodeURIComponent(q)}&limit=6`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: Paginated<Cliente> | null) => {
        if (!cancelado && body) setResultados(body.data);
      });
    return () => {
      cancelado = true;
    };
  }, [q]);

  /** Creación rápida: solo nombre; los datos se completan después. */
  async function crearRapido() {
    setCreando(true);
    try {
      const res = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: busqueda.trim() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al crear el cliente');
      onSelect({ id: body.id, nombre: body.nombre });
      setBusqueda('');
      setResultados([]);
      toast(`Cliente "${body.nombre}" creado`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al crear', 'error');
    } finally {
      setCreando(false);
    }
  }

  if (seleccionado) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-line bg-surface-muted px-3 py-2">
        <span className="text-sm font-medium text-content-primary">{seleccionado.nombre}</span>
        <Button size="sm" variant="ghost" type="button" onClick={() => onSelect(null)}>
          Cambiar
        </Button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        label="Cliente *"
        placeholder="Buscar por nombre, email o teléfono..."
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
      {busqueda.trim().length >= 2 && (
        <div className="absolute z-20 mt-1 w-full rounded-lg border border-line bg-surface p-1 shadow-lg">
          {resultados.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onSelect({ id: c.id, nombre: c.nombre });
                setBusqueda('');
              }}
              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-muted"
            >
              <span>{c.nombre}</span>
              <span className="text-xs text-content-secondary">{c.telefono ?? c.email ?? ''}</span>
            </button>
          ))}
          <button
            type="button"
            disabled={creando}
            onClick={crearRapido}
            className="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-brand-primary hover:bg-surface-muted disabled:opacity-60"
          >
            + Crear cliente “{busqueda.trim()}”
          </button>
        </div>
      )}
    </div>
  );
}
