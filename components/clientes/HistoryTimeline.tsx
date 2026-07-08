'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatDateTime, formatMoney } from '@/lib/utils/formatters';
import type { TipoVisita, Visita } from '@/types';

/**
 * Timeline de visitas/compras del cliente.
 * - Cronológico descendente con infinite scroll (IntersectionObserver).
 * - Formulario inline para registrar visita/compra; si el monto > 0
 *   la API acumula puntos automáticamente y se notifica al padre.
 */
export interface HistoryTimelineProps {
  clienteId: string;
  /** Notifica al perfil que hubo nueva visita (refresca puntos/LTV). */
  onVisitaRegistrada?: () => void;
  /** Oculta el formulario para usuarios VIEWER. */
  readonly?: boolean;
}

const COLOR_TIPO: Record<TipoVisita, string> = {
  VISITA: 'bg-brand-secondary',
  COMPRA: 'bg-brand-primary',
  SERVICIO: 'bg-brand-accent',
};

export function HistoryTimeline({ clienteId, onVisitaRegistrada, readonly = false }: HistoryTimelineProps) {
  const { config } = useTenantConfig();
  const { toast } = useToast();
  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [page, setPage] = useState(1);
  const [hayMas, setHayMas] = useState(true);
  const [cargando, setCargando] = useState(false);
  const centinelaRef = useRef<HTMLDivElement>(null);

  // Formulario inline
  const [monto, setMonto] = useState('');
  const [tipo, setTipo] = useState<TipoVisita>('VISITA');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);

  /** Carga una página del historial y la anexa al timeline. */
  const cargarPagina = useCallback(
    async (p: number, reemplazar = false) => {
      setCargando(true);
      try {
        const res = await fetch(`/api/clientes/${clienteId}/visitas?page=${p}&limit=10`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const body = await res.json();
        setVisitas((prev) => (reemplazar ? body.data : [...prev, ...body.data]));
        setHayMas(p < body.totalPages);
        setPage(p);
      } finally {
        setCargando(false);
      }
    },
    [clienteId]
  );

  useEffect(() => {
    void cargarPagina(1, true);
  }, [cargarPagina]);

  // Infinite scroll: observa el centinela al final de la lista
  useEffect(() => {
    const centinela = centinelaRef.current;
    if (!centinela) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hayMas && !cargando) {
          void cargarPagina(page + 1);
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(centinela);
    return () => observer.disconnect();
  }, [hayMas, cargando, page, cargarPagina]);

  /** Registra una nueva visita/compra. */
  async function registrarVisita() {
    setGuardando(true);
    try {
      const res = await fetch(`/api/clientes/${clienteId}/visitas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto: Number(monto || 0), tipo, notas: notas || undefined }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al registrar');

      setMonto('');
      setNotas('');
      await cargarPagina(1, true);
      onVisitaRegistrada?.();

      if (body.puntosOtorgados > 0) {
        toast(`Visita registrada: +${body.puntosOtorgados} puntos`, 'success');
      } else {
        toast('Visita registrada', 'success');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al registrar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card title="Historial de visitas y compras">
      {/* Formulario inline de registro */}
      {!readonly && (
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg bg-surface-muted p-3 sm:grid-cols-[1fr_1fr_2fr_auto]">
          <Input
            label="Monto"
            type="number"
            min="0"
            step="0.01"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0.00"
          />
          <Select
            label="Tipo"
            value={tipo}
            onChange={(v) => setTipo(v as TipoVisita)}
            options={[
              { value: 'VISITA', label: 'Visita' },
              { value: 'COMPRA', label: 'Compra' },
              { value: 'SERVICIO', label: 'Servicio' },
            ]}
          />
          <Input
            label="Notas"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Opcional"
          />
          <Button className="self-center" loading={guardando} onClick={registrarVisita}>
            Registrar
          </Button>
        </div>
      )}

      {/* Timeline */}
      <ol className="relative space-y-4 border-l border-line pl-4">
        {visitas.map((v) => (
          <li key={v.id} className="relative">
            {/* Punto del timeline coloreado por tipo de evento */}
            <span
              className={`absolute -left-[22px] top-1.5 h-3 w-3 rounded-full ${COLOR_TIPO[v.tipo]}`}
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-content-primary">
                {v.tipo === 'VISITA' ? 'Visita' : v.tipo === 'COMPRA' ? 'Compra' : 'Servicio'}
                {v.monto > 0 && (
                  <span className="ml-2 font-semibold text-brand-primary">
                    {formatMoney(v.monto, config.currency)}
                  </span>
                )}
              </p>
              <time className="text-xs text-content-secondary">{formatDateTime(v.fecha)}</time>
            </div>
            {v.notas && <p className="mt-0.5 text-xs text-content-secondary">{v.notas}</p>}
          </li>
        ))}

        {cargando && (
          <li className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </li>
        )}

        {!cargando && visitas.length === 0 && (
          <li className="text-sm text-content-secondary">Aún no hay visitas registradas.</li>
        )}
      </ol>

      {/* Centinela del infinite scroll */}
      <div ref={centinelaRef} aria-hidden="true" />
    </Card>
  );
}
