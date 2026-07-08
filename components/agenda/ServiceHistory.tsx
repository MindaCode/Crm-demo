'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { formatDate, formatMoney } from '@/lib/utils/formatters';
import type { Cita } from '@/types';

/**
 * Historial de servicios contratados por el cliente (módulo agenda).
 * Se muestra en el perfil cuando el módulo "agenda" está activo.
 */
export function ServiceHistory({ clienteId }: { clienteId: string }) {
  const { config } = useTenantConfig();
  const [citas, setCitas] = useState<Cita[] | null>(null);

  useEffect(() => {
    let cancelado = false;
    void fetch(`/api/citas?clienteId=${clienteId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((body: Cita[]) => {
        if (!cancelado) setCitas(body);
      });
    return () => {
      cancelado = true;
    };
  }, [clienteId]);

  return (
    <Card title="Historial de servicios">
      {citas === null ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : citas.length === 0 ? (
        <p className="text-sm text-content-secondary">Sin servicios registrados.</p>
      ) : (
        <ul className="space-y-2">
          {citas.map((cita) => (
            <li key={cita.id} className="flex items-baseline justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-content-primary">
                  {cita.servicioNombre}
                  <span className="ml-2 text-xs font-normal text-content-secondary">
                    con {cita.staff.nombre}
                  </span>
                </p>
                <p className="text-xs text-content-secondary">
                  {formatDate(cita.fecha + 'T00:00:00')} · {cita.horaInicio} · {cita.estado}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-brand-primary">
                {formatMoney(cita.precio, config.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
