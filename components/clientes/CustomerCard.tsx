'use client';

import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PointsBadge } from '@/components/fidelizacion/PointsBadge';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { calcularEdad, diasParaCumple, formatMoney } from '@/lib/utils/formatters';
import type { ClienteDetalle } from '@/types';

/**
 * Header del perfil de cliente: avatar con iniciales, tags, puntos,
 * LTV y datos de contacto con edad y alerta de cumpleaños (≤ 7 días).
 */
export function CustomerCard({ cliente }: { cliente: ClienteDetalle }) {
  const { config } = useTenantConfig();

  const edad = cliente.fechaNacimiento ? calcularEdad(cliente.fechaNacimiento) : null;
  const diasCumple = cliente.fechaNacimiento ? diasParaCumple(cliente.fechaNacimiento) : null;
  const cumpleProximo = diasCumple !== null && diasCumple <= 7;

  return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Avatar nombre={cliente.nombre} size="lg" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-content-primary">{cliente.nombre}</h1>
            {cliente.tags.map((tag) => (
              <Badge key={tag.id} color={tag.color}>
                {tag.nombre}
              </Badge>
            ))}
          </div>

          {/* Alerta de cumpleaños próximo */}
          {cumpleProximo && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-brand-accent/15 px-2 py-0.5 text-xs font-medium text-brand-accent">
              🎂 {diasCumple === 0 ? '¡Hoy es su cumpleaños!' : `Cumpleaños en ${diasCumple} día${diasCumple === 1 ? '' : 's'}`}
            </p>
          )}

          {/* Datos de contacto */}
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="text-content-secondary">Email:</dt>
              <dd className="truncate text-content-primary">{cliente.email ?? '—'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-content-secondary">Teléfono:</dt>
              <dd className="text-content-primary">{cliente.telefono ?? '—'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-content-secondary">Nacimiento:</dt>
              <dd className="text-content-primary">
                {cliente.fechaNacimiento ?? '—'}
                {edad !== null && ` (${edad} años)`}
              </dd>
            </div>
          </dl>
        </div>

        {/* Métricas clave */}
        <div className="flex shrink-0 gap-3">
          <div className="rounded-lg bg-surface-muted px-4 py-2 text-center">
            <p className="text-[11px] uppercase tracking-wide text-content-secondary">Puntos</p>
            <PointsBadge puntos={cliente.puntosAcumulados} />
          </div>
          <div className="rounded-lg bg-surface-muted px-4 py-2 text-center">
            <p className="text-[11px] uppercase tracking-wide text-content-secondary">LTV</p>
            <p className="text-lg font-bold text-brand-primary">
              {formatMoney(cliente.ltv, config.currency)}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
