'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import type { SistemaRecompensa } from '@/types';

/**
 * Módulo de Fidelización: configuración del programa de puntos.
 * - Ratio de puntos por unidad monetaria de compra.
 * - Umbral mínimo de canje y descripción de la recompensa.
 * Cada guardado crea una nueva versión activa (historial auditable).
 */
export default function FidelizacionPage() {
  const { toast } = useToast();
  const [config, setConfig] = useState<Omit<SistemaRecompensa, 'id' | 'activo'> | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const res = await fetch('/api/puntos', { cache: 'no-store' });
    if (res.ok) setConfig(await res.json());
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setGuardando(true);
    try {
      const res = await fetch('/api/puntos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Error al guardar');
      setConfig(body);
      toast('Programa de puntos actualizado', 'success');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Error al guardar', 'error');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold text-content-primary">Fidelización</h1>

      <Card title="Programa de puntos">
        {!config ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-5">
            <Input
              label="Puntos por unidad monetaria de compra"
              type="number"
              min="0"
              step="0.01"
              value={String(config.puntosPorCompra)}
              onChange={(e) =>
                setConfig({ ...config, puntosPorCompra: Number(e.target.value) })
              }
            />
            <p className="-mt-3 text-[11px] text-content-secondary">
              Ej.: con ratio 1, una compra de 50 otorga 50 puntos. Con 0.5, otorga 25.
            </p>
            <Input
              label="Umbral mínimo de canje (puntos)"
              type="number"
              min="1"
              value={String(config.umbralCanje)}
              onChange={(e) => setConfig({ ...config, umbralCanje: Number(e.target.value) })}
            />
            <Input
              label="Descripción de la recompensa"
              value={config.descripcionRecompensa}
              onChange={(e) =>
                setConfig({ ...config, descripcionRecompensa: e.target.value })
              }
              placeholder="Ej. 10% de descuento en tu próxima compra"
            />
            <div className="flex justify-end">
              <Button type="submit" loading={guardando}>
                Guardar programa
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card>
        <h3 className="mb-2 text-sm font-semibold text-content-primary">¿Cómo funciona?</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-content-secondary">
          <li>Cada visita o compra con monto registrado acumula puntos automáticamente.</li>
          <li>El canje se realiza desde el perfil del cliente cuando supera el umbral.</li>
          <li>Los cambios de configuración no afectan puntos ya otorgados.</li>
        </ul>
      </Card>
    </div>
  );
}
