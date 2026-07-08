'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useTags } from '@/hooks/useClientes';
import { useDebounce } from '@/hooks/useDebounce';
import { promocionSchema } from '@/lib/utils/validators';
import { resolverVariables } from '@/lib/utils/formatters';
import type { CanalEnvio, Promocion } from '@/types';

/**
 * Creador de promociones de marketing.
 * - Mensaje con variables dinámicas {{nombre}} y {{puntos}}.
 * - Segmentación multi-select por tags (por nombre).
 * - Previsualización con variables resueltas para un cliente de ejemplo.
 * - Contador de destinatarios estimados en tiempo real (debounce 300 ms).
 */

/** Cliente ficticio para la previsualización del mensaje. */
const CLIENTE_EJEMPLO = { nombre: 'María Pérez', puntos: 120 };

export function PromotionForm({ onCreated }: { onCreated: (p: Promocion) => void }) {
  const { tags } = useTags();
  const { toast } = useToast();

  const [titulo, setTitulo] = useState('');
  const [mensaje, setMensaje] = useState(
    'Hola {{nombre}}, tienes {{puntos}} puntos acumulados. ¡Visítanos esta semana!'
  );
  const [canal, setCanal] = useState<CanalEnvio>('WHATSAPP');
  const [tagsSeleccionados, setTagsSeleccionados] = useState<string[]>([]);
  const [destinatarios, setDestinatarios] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<{ titulo?: string; mensaje?: string }>({});

  // Contador de destinatarios en tiempo real según los tags elegidos
  const tagsDebounced = useDebounce(tagsSeleccionados, 300);
  useEffect(() => {
    let cancelado = false;
    void fetch(`/api/promociones?estimar=${encodeURIComponent(tagsDebounced.join(','))}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!cancelado && body) setDestinatarios(body.destinatarios);
      });
    return () => {
      cancelado = true;
    };
  }, [tagsDebounced]);

  // Previsualización con variables resueltas
  const preview = useMemo(() => resolverVariables(mensaje, CLIENTE_EJEMPLO), [mensaje]);

  function toggleTag(nombre: string) {
    setTagsSeleccionados((prev) =>
      prev.includes(nombre) ? prev.filter((t) => t !== nombre) : [...prev, nombre]
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrores({});

    const parsed = promocionSchema.safeParse({
      titulo,
      mensaje,
      tipo: canal,
      segmentoTags: tagsSeleccionados,
    });
    if (!parsed.success) {
      const campos = parsed.error.flatten().fieldErrors;
      setErrores({ titulo: campos.titulo?.[0], mensaje: campos.mensaje?.[0] });
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/promociones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al crear la promoción');
      toast('Promoción creada', 'success');
      setTitulo('');
      onCreated(body as Promocion);
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al crear', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card title="Nueva promoción">
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Input
            label="Título *"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            error={errores.titulo}
            placeholder="Ej. Promo de cumpleaños"
          />
          <Select
            label="Canal"
            value={canal}
            onChange={(v) => setCanal(v as CanalEnvio)}
            options={[
              { value: 'WHATSAPP', label: 'WhatsApp' },
              { value: 'EMAIL', label: 'Email' },
              { value: 'SMS', label: 'SMS' },
            ]}
          />
        </div>

        <div>
          <Textarea
            label="Mensaje *"
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            error={errores.mensaje}
          />
          <p className="mt-1 text-[11px] text-content-secondary">
            Variables disponibles: <code>{'{{nombre}}'}</code> y <code>{'{{puntos}}'}</code>
          </p>
        </div>

        {/* Segmentación por tags */}
        <div>
          <p className="mb-2 text-xs font-medium text-content-secondary">
            Segmento (sin tags = todos los clientes)
          </p>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const activo = tagsSeleccionados.includes(tag.nombre);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.nombre)}
                  aria-pressed={activo}
                  className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                  style={
                    activo
                      ? { backgroundColor: tag.color, borderColor: tag.color, color: '#fff' }
                      : { borderColor: tag.color, color: tag.color }
                  }
                >
                  {tag.nombre}
                </button>
              );
            })}
          </div>
          {destinatarios !== null && (
            <p className="mt-2 text-sm font-medium text-brand-primary">
              ≈ {destinatarios} destinatario{destinatarios === 1 ? '' : 's'} estimado
              {destinatarios === 1 ? '' : 's'}
            </p>
          )}
        </div>

        {/* Previsualización */}
        <div className="rounded-lg border border-dashed border-line bg-surface-muted p-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
            Previsualización ({CLIENTE_EJEMPLO.nombre}, {CLIENTE_EJEMPLO.puntos} pts)
          </p>
          <p className="whitespace-pre-wrap text-sm text-content-primary">{preview}</p>
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={guardando}>
            Crear promoción
          </Button>
        </div>
      </form>
    </Card>
  );
}
