'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils/formatters';
import type { CanjeRecompensa, SistemaRecompensa } from '@/types';

/**
 * Panel de fidelización del perfil de cliente:
 * - Muestra el umbral de canje y si el cliente ya puede canjear.
 * - Formulario de canje de puntos.
 * - Historial de canjes del cliente.
 */
export interface RewardsPanelProps {
  clienteId: string;
  puntosDisponibles: number;
  canjes: CanjeRecompensa[];
  /** Refresca el perfil tras un canje exitoso. */
  onCanje: () => void;
  readonly?: boolean;
}

export function RewardsPanel({
  clienteId,
  puntosDisponibles,
  canjes,
  onCanje,
  readonly = false,
}: RewardsPanelProps) {
  const { toast } = useToast();
  const [config, setConfig] = useState<Pick<SistemaRecompensa, 'umbralCanje' | 'descripcionRecompensa'> | null>(null);
  const [puntos, setPuntos] = useState('');
  const [canjeando, setCanjeando] = useState(false);

  // Carga la configuración del programa para mostrar el umbral
  useEffect(() => {
    void fetch('/api/puntos', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => c && setConfig(c));
  }, []);

  const puedeCanjear = config !== null && puntosDisponibles >= config.umbralCanje;

  async function canjear() {
    if (!config) return;
    setCanjeando(true);
    try {
      const res = await fetch('/api/puntos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteId,
          puntos: Number(puntos),
          descripcion: config.descripcionRecompensa,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'No se pudo canjear');
      toast(`Canje exitoso. Nuevo saldo: ${body.nuevoSaldo} puntos`, 'success');
      setPuntos('');
      onCanje();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo canjear', 'error');
    } finally {
      setCanjeando(false);
    }
  }

  return (
    <Card title="Fidelización">
      {config && (
        <p className="mb-3 text-xs text-content-secondary">
          Recompensa: <strong>{config.descripcionRecompensa}</strong> · Canje mínimo:{' '}
          <strong>{config.umbralCanje} puntos</strong>
          {puedeCanjear ? (
            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700">
              Puede canjear
            </span>
          ) : (
            <span className="ml-2 text-content-secondary">
              (faltan {Math.max(0, (config?.umbralCanje ?? 0) - puntosDisponibles)} puntos)
            </span>
          )}
        </p>
      )}

      {!readonly && (
        <div className="mb-4 flex gap-2">
          <Input
            type="number"
            min="1"
            placeholder={`Puntos a canjear (saldo: ${puntosDisponibles})`}
            value={puntos}
            onChange={(e) => setPuntos(e.target.value)}
          />
          <Button
            loading={canjeando}
            disabled={!puedeCanjear || !puntos || Number(puntos) <= 0}
            onClick={canjear}
          >
            Canjear
          </Button>
        </div>
      )}

      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-content-secondary">
        Historial de canjes
      </h4>
      <ul className="space-y-2">
        {canjes.length === 0 && (
          <li className="text-sm text-content-secondary">Sin canjes registrados.</li>
        )}
        {canjes.map((canje) => (
          <li key={canje.id} className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-content-primary">
              −{canje.puntosCanjeados} pts · {canje.descripcion}
            </span>
            <time className="shrink-0 text-xs text-content-secondary">{formatDate(canje.fecha)}</time>
          </li>
        ))}
      </ul>
    </Card>
  );
}
