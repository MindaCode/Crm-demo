'use client';

import { useState } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime } from '@/lib/utils/formatters';
import type { NotaCliente } from '@/types';

/**
 * Panel de notas del staff sobre el cliente.
 * Lista con autor y fecha + formulario inline para agregar nueva nota.
 */
export interface NotesPanelProps {
  clienteId: string;
  notas: NotaCliente[];
  /** Refresca el detalle del cliente tras agregar una nota. */
  onNotaAgregada: () => void;
  readonly?: boolean;
}

export function NotesPanel({ clienteId, notas, onNotaAgregada, readonly = false }: NotesPanelProps) {
  const { toast } = useToast();
  const [contenido, setContenido] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function agregarNota() {
    setGuardando(true);
    try {
      const res = await fetch(`/api/clientes/${clienteId}/notas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contenido: contenido.trim() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al guardar la nota');
      setContenido('');
      onNotaAgregada();
      toast('Nota agregada', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al guardar la nota', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card title="Notas del staff">
      {/* Formulario inline */}
      {!readonly && (
        <div className="mb-4 space-y-2">
          <Textarea
            placeholder="Escribe una nota sobre este cliente..."
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              loading={guardando}
              disabled={contenido.trim().length === 0}
              onClick={agregarNota}
            >
              Agregar nota
            </Button>
          </div>
        </div>
      )}

      <ul className="space-y-3">
        {notas.length === 0 && (
          <li className="text-sm text-content-secondary">Sin notas todavía.</li>
        )}
        {notas.map((nota) => (
          <li key={nota.id} className="flex gap-3 rounded-lg bg-surface-muted p-3">
            <Avatar nombre={nota.autor.nombre} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-content-primary">{nota.autor.nombre}</p>
                <time className="text-[11px] text-content-secondary">
                  {formatDateTime(nota.createdAt)}
                </time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-content-primary">
                {nota.contenido}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
