'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import type { RetencionMes } from '@/types';

/**
 * Gráfico de retención: clientes con ≥2 visitas por mes (6 meses).
 * AreaChart de Recharts con el color de marca del tenant.
 */
export function RetentionChart({ data }: { data: RetencionMes[] }) {
  return (
    <Card title={`Retención de clientes (últimos ${data.length} meses)`}>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              {/* Degradado basado en la variable CSS de marca */}
              <linearGradient id="retencion-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
            <Tooltip
              formatter={(value) => [`${Number(value ?? 0)} clientes`, 'Retenidos']}
              contentStyle={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="clientesRetenidos"
              stroke="var(--color-brand-primary)"
              strokeWidth={2}
              fill="url(#retencion-fill)"
              isAnimationActive
              animationDuration={900}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
